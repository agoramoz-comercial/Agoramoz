'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { lerCsvOportunidades, oportunidadeNova, type OportunidadeNova } from '@/lib/crm/oportunidades-importar';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { chavesCrm } from '@/lib/seguranca/chaves-crm';
import { cifrar, indiceEmail } from '@/lib/seguranca/cifra';

/**
 * OPO-02 — Criar oportunidades à mão e importar o pipeline de uma folha de
 * cálculo. Quem cria fica como responsável. A auditoria não leva nomes.
 */

export type EstadoOportunidades = { ok: boolean; mensagem: string; erros?: { linha: number; motivo: string }[] } | null;
type Sb = NonNullable<ReturnType<typeof dbAdmin>>;
const MAX_FICHEIRO = 2_000_000;
const CAMPOS = ['fase', 'valor', 'moeda', 'fecho', 'proxima_accao', 'proxima_data'] as const;

function linhaDeal(o: OportunidadeNova, contactId: string, orgId: string | null, dono: string) {
  return {
    contact_id: contactId,
    organisation_id: orgId,
    stage: o.fase,
    valor: o.valor ?? null,
    moeda: o.moeda ?? null,
    data_prevista_fecho: o.fecho ?? null,
    proxima_accao: o.proxima_accao ?? null,
    next_action_at: o.proxima_data ? `${o.proxima_data}T09:00:00+02:00` : null,
    owner_id: dono,
  };
}

async function auditar(sb: Sb, actor: string, action: string, id: string, after?: Record<string, unknown>) {
  await sb.from('audit_log').insert({ actor_id: actor, actor_type: 'user', action, entity_type: 'deal', entity_id: id, after: after ?? null });
}

export async function criarOportunidade(_: EstadoOportunidades, form: FormData): Promise<EstadoOportunidades> {
  const sessao = await requireRole(['admin', 'comercial']);
  const contacto = z.string().uuid().safeParse(form.get('contacto'));
  if (!contacto.success) return { ok: false, mensagem: 'Escolha o contacto.' };
  const r = oportunidadeNova.safeParse(Object.fromEntries(CAMPOS.map((k) => [k, String(form.get(k) ?? '')])));
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const { data: c } = await sb.from('contacts').select('organisation_id').eq('id', contacto.data).maybeSingle();
  if (!c) return { ok: false, mensagem: 'Contacto inexistente.' };
  const { data, error } = await sb
    .from('deals')
    .insert(linhaDeal(r.data, contacto.data, (c.organisation_id as string | null) ?? null, sessao.userId))
    .select('id')
    .single();
  if (error || !data) {
    log.warn('crm.oportunidade.criar', { outcome: 'failed', reason: error?.code ?? 'desconhecido' });
    return { ok: false, mensagem: error?.code === '23514' ? 'Fase ainda não activa: falta aplicar a migração 0031.' : 'Não foi possível criar.' };
  }
  await auditar(sb, sessao.userId, 'oportunidade.criar', data.id, { stage: r.data.fase });
  revalidatePath('/admin/oportunidades');
  redirect(`/admin/oportunidades/${data.id}`);
}

async function orgPorNome(sb: Sb, nome: string, cache: Map<string, string>): Promise<string | null> {
  const k = nome.toLowerCase();
  if (cache.has(k)) return cache.get(k)!;
  const { data } = await sb.from('organisations').select('id').eq('normalized_name', k).limit(1).maybeSingle();
  let id = (data?.id as string | undefined) ?? null;
  if (!id) {
    const novo = await sb.from('organisations').insert({ name: nome, normalized_name: k, fonte: 'importação do pipeline' }).select('id').single();
    id = (novo.data?.id as string | undefined) ?? null;
  }
  if (id) cache.set(k, id);
  return id;
}

export async function importarOportunidades(_: EstadoOportunidades, form: FormData): Promise<EstadoOportunidades> {
  const sessao = await requireRole(['admin', 'comercial']);
  const ficheiro = form.get('ficheiro');
  if (!(ficheiro instanceof File) || ficheiro.size === 0) return { ok: false, mensagem: 'Escolha um ficheiro CSV.' };
  if (ficheiro.size > MAX_FICHEIRO) return { ok: false, mensagem: 'O ficheiro tem mais de 2 MB.' };
  const leitura = lerCsvOportunidades(await ficheiro.text());
  if (leitura.validos.length === 0) return { ok: false, mensagem: 'Nenhuma linha válida.', erros: leitura.erros.slice(0, 20) };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const chaves = chavesCrm();
  const cifra = (v: string) => (chaves ? cifrar(v, chaves) : v);
  const orgs = new Map<string, string>();

  let criadas = 0;
  let contactosNovos = 0;
  let falhas = 0;
  for (const l of leitura.validos) {
    const orgId = l.organizacao ? await orgPorNome(sb, l.organizacao, orgs) : null;
    let contactId: string | null = null;
    let contactOrg: string | null = null;
    if (l.contacto.email) {
      const indice = chaves ? indiceEmail(l.contacto.email, chaves) : l.contacto.email;
      const { data } = await sb.from('contacts').select('id, organisation_id').eq('normalized_email', indice).maybeSingle();
      contactId = (data?.id as string | undefined) ?? null;
      contactOrg = (data?.organisation_id as string | null | undefined) ?? null;
    }
    if (!contactId) {
      const nome = l.contacto.nome ?? l.contacto.email!;
      const { data } = await sb
        .from('contacts')
        .insert({
          name: cifra(nome),
          email: l.contacto.email ? cifra(l.contacto.email) : null,
          normalized_email: l.contacto.email ? (chaves ? indiceEmail(l.contacto.email, chaves) : l.contacto.email) : null,
          organisation_id: orgId,
          source: 'importacao',
        })
        .select('id')
        .single();
      contactId = (data?.id as string | undefined) ?? null;
      if (contactId) contactosNovos++;
    }
    if (!contactId) {
      falhas++;
      continue;
    }
    const { error } = await sb.from('deals').insert(linhaDeal(l.oportunidade, contactId, orgId ?? contactOrg, sessao.userId));
    if (error) {
      falhas++;
      log.warn('crm.oportunidade.importar', { outcome: 'failed', reason: error.code ?? 'desconhecido' });
    } else criadas++;
  }
  await auditar(sb, sessao.userId, 'oportunidade.importar', 'lote', { criadas, contactosNovos, falhas, invalidas: leitura.erros.length });
  revalidatePath('/admin/oportunidades');
  return {
    ok: falhas === 0,
    mensagem: `${criadas} oportunidades criadas (${contactosNovos} contactos novos). ${falhas ? `${falhas} falharam. ` : ''}${leitura.erros.length} linhas com erro.`,
    erros: leitura.erros.slice(0, 20),
  };
}
