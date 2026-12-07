'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { dominioDe, lerCsvOrganizacoes, organizacaoNova, pessoaNova, redesDe, type OrganizacaoNova, type PessoaNova } from '@/lib/crm/organizacoes-importar';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { chavesCrm } from '@/lib/seguranca/chaves-crm';
import { cifrar, indiceEmail } from '@/lib/seguranca/cifra';

/**
 * ORG-02 — Criar, editar, importar e apagar organizações, e juntar-lhes
 * pessoas com papel na compra. As pessoas são dados pessoais: cifradas como
 * os contactos (0027). A auditoria nunca leva nomes nem e-mails.
 */

export type EstadoOrganizacoes = { ok: boolean; mensagem: string; erros?: { linha: number; motivo: string }[] } | null;

type Sb = NonNullable<ReturnType<typeof dbAdmin>>;
const MAX_FICHEIRO = 2_000_000;
const PAISES = new Set(['mz', 'pt', 'br', 'ch', 'sg', 'us', 'uk', 'de', 'fr', 'ae', 'sa', 'za', 'ca']);

const campos = (form: FormData, nomes: readonly string[]) => Object.fromEntries(nomes.map((n) => [n, String(form.get(n) ?? '')]));
const CAMPOS_ORG = [
  'nome',
  'website',
  'telefone',
  'email',
  'colaboradores',
  'setor',
  'endereco',
  'cidade',
  'pais',
  'linkedin',
  'facebook',
  'instagram',
  'fonte',
  'fonte_data',
  'notas',
] as const;
const CAMPOS_PESSOA = ['nome', 'cargo', 'papel', 'email', 'telefone', 'linkedin', 'fonte', 'fonte_data'] as const;

function linhaOrganizacao(o: OrganizacaoNova) {
  const dominio = dominioDe(o.website);
  return {
    name: o.nome,
    normalized_name: o.nome.toLowerCase(),
    domain: dominio ?? null,
    normalized_domain: dominio ?? null,
    website: o.website ?? null,
    telefone: o.telefone ?? null,
    email_geral: o.email ?? null,
    colaboradores: o.colaboradores ?? null,
    sector: o.setor ?? null,
    endereco: o.endereco ?? null,
    cidade: o.cidade ?? null,
    country_code: PAISES.has(o.pais) ? o.pais : null,
    redes: redesDe(o),
    fonte: o.fonte ?? null,
    fonte_data: o.fonte_data ?? null,
    notas: o.notas ?? null,
  };
}

function linhaPessoa(p: PessoaNova, organisationId: string, source: string) {
  const chaves = chavesCrm();
  const c = (v: string) => (chaves ? cifrar(v, chaves) : v);
  return {
    organisation_id: organisationId,
    name: c(p.nome),
    email: p.email ? c(p.email) : null,
    normalized_email: p.email ? (chaves ? indiceEmail(p.email, chaves) : p.email) : null,
    phone: p.telefone ? c(p.telefone) : null,
    linkedin: p.linkedin ? c(p.linkedin) : null,
    role: p.cargo ?? null,
    papel: p.papel ?? null,
    fonte: p.fonte ?? null,
    fonte_data: p.fonte_data ?? null,
    source,
  };
}

async function auditar(sb: Sb, actor: string, action: string, entityType: string, entity: string, after?: Record<string, unknown>) {
  await sb.from('audit_log').insert({ actor_id: actor, actor_type: 'user', action, entity_type: entityType, entity_id: entity, after: after ?? null });
}

/** A organização que já existe com o mesmo domínio ou o mesmo nome. */
async function existente(sb: Sb, o: OrganizacaoNova, excepto?: string): Promise<string | null> {
  const dominio = dominioDe(o.website);
  if (dominio) {
    const { data } = await sb.from('organisations').select('id').eq('normalized_domain', dominio).limit(1).maybeSingle();
    if (data && data.id !== excepto) return data.id as string;
  }
  const { data } = await sb.from('organisations').select('id').eq('normalized_name', o.nome.toLowerCase()).limit(1).maybeSingle();
  return data && data.id !== excepto ? (data.id as string) : null;
}

export async function criarOrganizacao(_: EstadoOrganizacoes, form: FormData): Promise<EstadoOrganizacoes> {
  const sessao = await requireRole(['admin', 'comercial']);
  const r = organizacaoNova.safeParse(campos(form, CAMPOS_ORG));
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  if (await existente(sb, r.data)) return { ok: false, mensagem: 'Já existe uma organização com este nome ou website.' };

  const { data, error } = await sb.from('organisations').insert(linhaOrganizacao(r.data)).select('id').single();
  if (error || !data) {
    log.warn('crm.organizacao.criar', { outcome: 'failed', reason: error?.code ?? 'desconhecido' });
    return { ok: false, mensagem: error?.code === '42703' ? 'Falta aplicar a migração 0029.' : 'Não foi possível criar a organização.' };
  }
  await auditar(sb, sessao.userId, 'organizacao.criar', 'organisations', data.id);
  revalidatePath('/admin/organizacoes');
  redirect(`/admin/organizacoes/${data.id}`);
}

export async function editarOrganizacao(_: EstadoOrganizacoes, form: FormData): Promise<EstadoOrganizacoes> {
  const sessao = await requireRole(['admin', 'comercial']);
  const id = z.string().uuid().safeParse(form.get('id'));
  const r = organizacaoNova.safeParse(campos(form, CAMPOS_ORG));
  if (!id.success) return { ok: false, mensagem: 'Organização inválida.' };
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  if (await existente(sb, r.data, id.data)) return { ok: false, mensagem: 'Já existe outra organização com este nome ou website.' };

  const { error, count } = await sb.from('organisations').update(linhaOrganizacao(r.data), { count: 'exact' }).eq('id', id.data);
  if (error || !count) {
    log.warn('crm.organizacao.editar', { outcome: 'failed', reason: error?.code ?? 'nao_encontrada' });
    return { ok: false, mensagem: 'Não foi possível guardar.' };
  }
  await auditar(sb, sessao.userId, 'organizacao.editar', 'organisations', id.data);
  revalidatePath(`/admin/organizacoes/${id.data}`);
  revalidatePath('/admin/organizacoes');
  return { ok: true, mensagem: 'Guardado.' };
}

export async function importarOrganizacoes(_: EstadoOrganizacoes, form: FormData): Promise<EstadoOrganizacoes> {
  const sessao = await requireRole(['admin', 'comercial']);
  const ficheiro = form.get('ficheiro');
  if (!(ficheiro instanceof File) || ficheiro.size === 0) return { ok: false, mensagem: 'Escolha um ficheiro CSV.' };
  if (ficheiro.size > MAX_FICHEIRO) return { ok: false, mensagem: 'O ficheiro tem mais de 2 MB.' };
  const leitura = lerCsvOrganizacoes(await ficheiro.text());
  if (leitura.validos.length === 0) return { ok: false, mensagem: 'Nenhuma linha válida.', erros: leitura.erros.slice(0, 20) };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };

  let criadas = 0;
  let existentes = 0;
  let pessoas = 0;
  let falhas = 0;
  for (const l of leitura.validos) {
    let id = await existente(sb, l.organizacao);
    if (id) existentes++;
    else {
      const { data, error } = await sb.from('organisations').insert(linhaOrganizacao(l.organizacao)).select('id').single();
      if (error || !data) {
        falhas++;
        log.warn('crm.organizacao.importar', { outcome: 'failed', reason: error?.code ?? 'desconhecido' });
        continue;
      }
      id = data.id as string;
      criadas++;
    }
    for (const p of l.pessoas) {
      const linha = linhaPessoa(p, id, 'importacao');
      const q = linha.normalized_email
        ? sb.from('contacts').upsert(linha, { onConflict: 'normalized_email', ignoreDuplicates: true }).select('id')
        : sb.from('contacts').insert(linha).select('id');
      const { data } = await q;
      pessoas += data?.length ?? 0;
    }
  }
  await auditar(sb, sessao.userId, 'organizacao.importar', 'organisations', 'lote', { criadas, existentes, pessoas, falhas, invalidas: leitura.erros.length });
  revalidatePath('/admin/organizacoes');
  return {
    ok: falhas === 0,
    mensagem: `${criadas} organizações criadas, ${existentes} já existiam, ${pessoas} pessoas adicionadas.${falhas ? ` ${falhas} falharam (falta aplicar a 0029?).` : ''} ${leitura.erros.length} linhas com erro.`,
    erros: leitura.erros.slice(0, 20),
  };
}

const pedidoApagar = z.object({ id: z.string().uuid(), confirmacao: z.literal('APAGAR') });

/** Só a administração. As pessoas e oportunidades ficam, sem organização (FK «set null»). */
export async function apagarOrganizacao(_: EstadoOrganizacoes, form: FormData): Promise<EstadoOrganizacoes> {
  const sessao = await requireRole(['admin']);
  const r = pedidoApagar.safeParse({ id: form.get('id'), confirmacao: String(form.get('confirmacao') ?? '').trim() });
  if (!r.success) return { ok: false, mensagem: 'Escreva APAGAR para confirmar.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const { error, count } = await sb.from('organisations').delete({ count: 'exact' }).eq('id', r.data.id);
  if (error || !count) {
    log.warn('crm.organizacao.apagar', { outcome: 'failed', reason: error?.code ?? 'nao_encontrada' });
    return { ok: false, mensagem: 'Não foi possível apagar a organização.' };
  }
  await auditar(sb, sessao.userId, 'organizacao.apagar', 'organisations', r.data.id);
  revalidatePath('/admin/organizacoes');
  redirect('/admin/organizacoes');
}

export async function adicionarPessoa(_: EstadoOrganizacoes, form: FormData): Promise<EstadoOrganizacoes> {
  const sessao = await requireRole(['admin', 'comercial']);
  const org = z.string().uuid().safeParse(form.get('organizacao'));
  const r = pessoaNova.safeParse(campos(form, CAMPOS_PESSOA));
  if (!org.success) return { ok: false, mensagem: 'Organização inválida.' };
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const { data, error } = await sb
    .from('contacts')
    .insert(linhaPessoa(r.data, org.data, 'manual'))
    .select('id')
    .single();
  if (error?.code === '23505') return { ok: false, mensagem: 'Já existe um contacto com este e-mail.' };
  if (error || !data) {
    log.warn('crm.pessoa.criar', { outcome: 'failed', reason: error?.code ?? 'desconhecido' });
    return { ok: false, mensagem: error?.code === '23502' || error?.code === '42703' ? 'Falta aplicar a migração 0029.' : 'Não foi possível adicionar.' };
  }
  await auditar(sb, sessao.userId, 'contacto.criar', 'contacts', data.id, { papel: r.data.papel ?? null, organizacao: org.data });
  revalidatePath(`/admin/organizacoes/${org.data}`);
  return { ok: true, mensagem: 'Pessoa adicionada.' };
}
