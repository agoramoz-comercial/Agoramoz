'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { pessoaNova } from '@/lib/crm/organizacoes-importar';
import { contactoNovo, lerCsvContactos, type ContactoNovo } from '@/lib/crm/contactos-importar';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { chavesCrm } from '@/lib/seguranca/chaves-crm';
import { cifrar, indiceEmail } from '@/lib/seguranca/cifra';

/**
 * CONT-02 — Criar, importar e apagar contactos na consola.
 *
 * A tabela `contacts` só deixa a equipa ler (RLS). As escritas passam por aqui:
 * papel verificado, dados cifrados com AES-256-GCM quando há `CRM_CIFRA_CHAVE`,
 * e cada escrita fica na auditoria, sem dados pessoais.
 */

export type EstadoContactos = { ok: boolean; mensagem: string; erros?: { linha: number; motivo: string }[] } | null;

const MAX_FICHEIRO = 2_000_000;

async function linhaParaBase(sb: NonNullable<ReturnType<typeof dbAdmin>>, c: ContactoNovo, source: string) {
  const chaves = chavesCrm();
  const dominio = c.email.split('@')[1];
  const [{ data: publico }, { data: org }] = await Promise.all([
    sb.from('public_email_domains').select('domain').eq('domain', dominio).maybeSingle(),
    c.organizacao
      ? sb.from('organisations').select('id').eq('normalized_name', c.organizacao.toLowerCase()).limit(1).maybeSingle()
      : sb.from('organisations').select('id').eq('normalized_domain', dominio).maybeSingle(),
  ]);
  return {
    name: chaves ? cifrar(c.nome, chaves) : c.nome,
    email: chaves ? cifrar(c.email, chaves) : c.email,
    normalized_email: chaves ? indiceEmail(c.email, chaves) : c.email,
    phone: c.telefone ? (chaves ? cifrar(c.telefone, chaves) : c.telefone) : null,
    role: c.cargo ?? null,
    source,
    organisation_id: publico && !c.organizacao ? null : ((org as { id: string } | null)?.id ?? null),
  };
}

async function auditar(sb: NonNullable<ReturnType<typeof dbAdmin>>, actor: string, action: string, entity: string, after?: Record<string, unknown>) {
  await sb.from('audit_log').insert({ actor_id: actor, actor_type: 'user', action, entity_type: 'contacts', entity_id: entity, after: after ?? null });
}

export async function criarContacto(_: EstadoContactos, form: FormData): Promise<EstadoContactos> {
  const sessao = await requireRole(['admin', 'comercial']);
  const r = contactoNovo.safeParse({
    nome: form.get('nome') ?? '',
    email: form.get('email') ?? '',
    telefone: form.get('telefone') ?? '',
    cargo: form.get('cargo') ?? '',
  });
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };

  const { data, error } = await sb
    .from('contacts')
    .insert(await linhaParaBase(sb, r.data, 'manual'))
    .select('id')
    .single();
  if (error?.code === '23505') return { ok: false, mensagem: 'Já existe um contacto com este e-mail.' };
  if (error || !data) {
    log.warn('crm.contacto.criar', { outcome: 'failed', reason: error?.code ?? 'desconhecido' });
    return { ok: false, mensagem: 'Não foi possível criar o contacto.' };
  }
  await auditar(sb, sessao.userId, 'contacto.criar', data.id);
  revalidatePath('/admin/contactos');
  redirect(`/admin/contactos/${data.id}`);
}

export async function importarContactos(_: EstadoContactos, form: FormData): Promise<EstadoContactos> {
  const sessao = await requireRole(['admin', 'comercial']);
  const ficheiro = form.get('ficheiro');
  if (!(ficheiro instanceof File) || ficheiro.size === 0) return { ok: false, mensagem: 'Escolha um ficheiro CSV.' };
  if (ficheiro.size > MAX_FICHEIRO) return { ok: false, mensagem: 'O ficheiro tem mais de 2 MB.' };
  const leitura = lerCsvContactos(await ficheiro.text());
  if (leitura.validos.length === 0) return { ok: false, mensagem: 'Nenhuma linha válida.', erros: leitura.erros.slice(0, 20) };

  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const linhas = [];
  for (const c of leitura.validos) linhas.push(await linhaParaBase(sb, c, 'importacao'));

  const { data, error } = await sb.from('contacts').upsert(linhas, { onConflict: 'normalized_email', ignoreDuplicates: true }).select('id');
  if (error) {
    log.warn('crm.contacto.importar', { outcome: 'failed', reason: error.code ?? 'desconhecido' });
    return { ok: false, mensagem: 'Não foi possível importar.', erros: leitura.erros.slice(0, 20) };
  }
  const criados = data?.length ?? 0;
  const existentes = leitura.validos.length - criados;
  await auditar(sb, sessao.userId, 'contacto.importar', 'lote', { criados, existentes, invalidos: leitura.erros.length });
  revalidatePath('/admin/contactos');
  return {
    ok: true,
    mensagem: `${criados} contactos importados. ${existentes} já existiam e ficaram como estavam. ${leitura.erros.length} linhas com erro.`,
    erros: leitura.erros.slice(0, 20),
  };
}

const pedidoApagar = z.object({ id: z.string().uuid(), confirmacao: z.literal('APAGAR') });

/**
 * Apagar é definitivo e só a administração pode: leva consigo as oportunidades,
 * as actividades, as respostas e os consentimentos do contacto (direito ao
 * apagamento). A auditoria guarda quem apagou e quantos registos foram.
 */
export async function apagarContacto(_: EstadoContactos, form: FormData): Promise<EstadoContactos> {
  const sessao = await requireRole(['admin']);
  const r = pedidoApagar.safeParse({ id: form.get('id'), confirmacao: String(form.get('confirmacao') ?? '').trim() });
  if (!r.success) return { ok: false, mensagem: 'Escreva APAGAR para confirmar.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };

  const { count: oportunidades } = await sb.from('deals').select('id', { count: 'exact', head: true }).eq('contact_id', r.data.id);
  const { error, count } = await sb.from('contacts').delete({ count: 'exact' }).eq('id', r.data.id);
  if (error || !count) {
    log.warn('crm.contacto.apagar', { outcome: 'failed', reason: error?.code ?? 'nao_encontrado' });
    return { ok: false, mensagem: 'Não foi possível apagar o contacto.' };
  }
  await auditar(sb, sessao.userId, 'contacto.apagar', r.data.id, { oportunidades: oportunidades ?? 0 });
  revalidatePath('/admin/contactos');
  redirect('/admin/contactos');
}

/**
 * Editar um contacto: dados, papel na compra e a organização a que pertence.
 * Os dados pessoais voltam a ser cifrados; o e-mail pode ficar vazio.
 */
export async function editarContacto(_: EstadoContactos, form: FormData): Promise<EstadoContactos> {
  const sessao = await requireRole(['admin', 'comercial']);
  const id = z.string().uuid().safeParse(form.get('id'));
  const orgBruta = String(form.get('organizacao') ?? '');
  const org = orgBruta ? z.string().uuid().safeParse(orgBruta) : null;
  const r = pessoaNova.safeParse(
    Object.fromEntries(['nome', 'cargo', 'papel', 'email', 'telefone', 'linkedin', 'fonte', 'fonte_data'].map((k) => [k, String(form.get(k) ?? '')])),
  );
  if (!id.success || (org && !org.success)) return { ok: false, mensagem: 'Pedido inválido.' };
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const chaves = chavesCrm();
  const c = (v: string) => (chaves ? cifrar(v, chaves) : v);
  const p = r.data;
  const { error, count } = await sb
    .from('contacts')
    .update(
      {
        name: c(p.nome),
        email: p.email ? c(p.email) : null,
        normalized_email: p.email ? (chaves ? indiceEmail(p.email, chaves) : p.email) : null,
        phone: p.telefone ? c(p.telefone) : null,
        linkedin: p.linkedin ? c(p.linkedin) : null,
        role: p.cargo ?? null,
        papel: p.papel ?? null,
        fonte: p.fonte ?? null,
        fonte_data: p.fonte_data ?? null,
        organisation_id: org?.success ? org.data : null,
      },
      { count: 'exact' },
    )
    .eq('id', id.data);
  if (error?.code === '23505') return { ok: false, mensagem: 'Já existe outro contacto com este e-mail.' };
  if (error || !count) {
    log.warn('crm.contacto.editar', { outcome: 'failed', reason: error?.code ?? 'nao_encontrado' });
    return { ok: false, mensagem: 'Não foi possível guardar.' };
  }
  await auditar(sb, sessao.userId, 'contacto.editar', id.data, { papel: p.papel ?? null, organizacao: org?.success ? org.data : null });
  revalidatePath(`/admin/contactos/${id.data}`);
  revalidatePath('/admin/contactos');
  return { ok: true, mensagem: 'Guardado.' };
}
