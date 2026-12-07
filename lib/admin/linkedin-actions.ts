'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { dbAdmin } from '@/lib/db/client';
import { gerarRascunhos } from '@/lib/linkedin/gerar';
import { PERFIS, podeAprovar, podeEditar, postNovo, type PostDono } from '@/lib/linkedin/posts';
import { log } from '@/lib/log/logger';

/** LNK-01 — Criar, gerar com IA, editar, aprovar, recusar e apagar publicações LinkedIn. Tudo na auditoria. */

export type EstadoLinkedinForm = { ok: boolean; mensagem: string } | null;
type Sb = NonNullable<ReturnType<typeof dbAdmin>>;
const PAPEIS = ['admin', 'comercial'] as const;
const SEM_TABELA = 'Falta aplicar a migração 0032.';

async function auditar(sb: Sb, actor: string, action: string, id: string, after?: Record<string, unknown>) {
  await sb.from('audit_log').insert({ actor_id: actor, actor_type: 'user', action, entity_type: 'linkedin_post', entity_id: id, after: after ?? null });
}

function ler(form: FormData) {
  return postNovo.safeParse({
    perfil: String(form.get('perfil') ?? ''),
    texto: String(form.get('texto') ?? ''),
    agendado: String(form.get('agendado') ?? ''),
    fonte: String(form.get('fonte') ?? ''),
  });
}

export async function criarPost(_: EstadoLinkedinForm, form: FormData): Promise<EstadoLinkedinForm> {
  const s = await requireRole(PAPEIS);
  const r = ler(form);
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const origem = form.get('origem') === 'ia' ? 'ia' : 'manual';
  const { data, error } = await sb
    .from('linkedin_posts')
    .insert({ perfil: r.data.perfil, autor_id: s.userId, texto: r.data.texto, agendado_para: r.data.agendado, fonte: r.data.fonte, origem })
    .select('id')
    .single();
  if (error || !data) {
    log.warn('linkedin.criar', { outcome: 'failed', reason: error?.code ?? 'desconhecido' });
    return { ok: false, mensagem: error?.code === '42P01' ? SEM_TABELA : 'Não foi possível guardar.' };
  }
  await auditar(sb, s.userId, 'linkedin.criar', data.id, { perfil: r.data.perfil, origem });
  revalidatePath('/admin/linkedin');
  return { ok: true, mensagem: 'Rascunho guardado.' };
}

const gerarSchema = z.object({
  perfil: z.enum(PERFIS),
  tema: z.string().trim().min(3, 'Diga o tema.').max(200),
  material: z.string().trim().max(8000),
});
export type EstadoGerar = { ok: true; rascunhos: string[]; perfil: string; fonte: string } | { ok: false; mensagem: string } | null;

/** Só devolve textos para o formulário: nada se grava sem a pessoa escolher e guardar. */
export async function gerarComIa(_: EstadoGerar, form: FormData): Promise<EstadoGerar> {
  await requireRole(PAPEIS);
  const r = gerarSchema.safeParse({ perfil: form.get('perfil'), tema: form.get('tema') ?? '', material: form.get('material') ?? '' });
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const env = serverEnv();
  if (!env.KIMI_API_KEY) return { ok: false, mensagem: 'A IA está desligada (falta KIMI_API_KEY).' };
  const g = await gerarRascunhos({ chave: env.KIMI_API_KEY, modelo: env.KIMI_MODEL, baseUrl: env.KIMI_BASE_URL }, r.data.perfil, r.data.tema, r.data.material);
  if (!g.ok) return { ok: false, mensagem: g.erro };
  return { ok: true, rascunhos: g.rascunhos, perfil: r.data.perfil, fonte: r.data.tema };
}

async function carregar(sb: Sb, id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const { data } = await sb.from('linkedin_posts').select('perfil, autor_id, estado').eq('id', id).maybeSingle();
  return (data as PostDono | null) ?? null;
}

export async function editarPost(_: EstadoLinkedinForm, form: FormData): Promise<EstadoLinkedinForm> {
  const s = await requireRole(PAPEIS);
  const id = String(form.get('id') ?? '');
  const r = ler(form);
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const p = await carregar(sb, id);
  if (!p || !podeEditar(p, s.userId, s.papel)) return { ok: false, mensagem: 'Não pode editar esta publicação.' };
  // Editar um post aprovado devolve-o a rascunho: o texto novo precisa de nova aprovação.
  const { error } = await sb
    .from('linkedin_posts')
    .update({
      texto: r.data.texto,
      agendado_para: r.data.agendado,
      fonte: r.data.fonte,
      estado: 'rascunho',
      aprovado_por: null,
      erro: null,
      actualizado_em: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) return { ok: false, mensagem: 'Não foi possível guardar.' };
  await auditar(sb, s.userId, 'linkedin.editar', id);
  revalidatePath('/admin/linkedin');
  return { ok: true, mensagem: 'Guardado. Volta a precisar de aprovação.' };
}

export async function decidirPost(_: EstadoLinkedinForm, form: FormData): Promise<EstadoLinkedinForm> {
  const s = await requireRole(PAPEIS);
  const id = String(form.get('id') ?? '');
  const decisao = form.get('decisao');
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const p = await carregar(sb, id);
  if (!p) return { ok: false, mensagem: 'Publicação não encontrada.' };
  if (decisao === 'apagar') {
    if (p.estado === 'publicado' || !podeEditar(p, s.userId, s.papel)) return { ok: false, mensagem: 'Não pode apagar esta publicação.' };
    await sb.from('linkedin_posts').delete().eq('id', id);
    await auditar(sb, s.userId, 'linkedin.apagar', id);
  } else if (decisao === 'aprovar' || decisao === 'recusar') {
    if (!podeAprovar(p, s.userId, s.papel))
      return { ok: false, mensagem: p.perfil === 'empresa' ? 'Só o admin aprova a página da empresa.' : 'Só o dono do perfil aprova.' };
    const estado = decisao === 'aprovar' ? 'aprovado' : 'recusado';
    await sb
      .from('linkedin_posts')
      .update({ estado, aprovado_por: decisao === 'aprovar' ? s.userId : null, erro: null, actualizado_em: new Date().toISOString() })
      .eq('id', id);
    await auditar(sb, s.userId, `linkedin.${decisao}`, id);
  } else return { ok: false, mensagem: 'Decisão desconhecida.' };
  revalidatePath('/admin/linkedin');
  return { ok: true, mensagem: 'Feito.' };
}
