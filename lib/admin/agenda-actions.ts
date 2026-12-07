'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { reuniaoNova } from '@/lib/agendamento/manual';
import { requireRole } from '@/lib/auth/session';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';

/** AGD-02 — Criar, editar e apagar reuniões manuais. Cada escrita fica na auditoria. */

export type EstadoAgendaForm = { ok: boolean; mensagem: string } | null;
const CAMPOS = ['titulo', 'inicio', 'fim', 'local', 'notas', 'estado', 'contacto', 'organizacao', 'oportunidade'] as const;

function ler(form: FormData) {
  return reuniaoNova.safeParse(Object.fromEntries(CAMPOS.map((k) => [k, String(form.get(k) ?? '')])));
}

async function auditar(sb: NonNullable<ReturnType<typeof dbAdmin>>, actor: string, action: string, id: string) {
  await sb.from('audit_log').insert({ actor_id: actor, actor_type: 'user', action, entity_type: 'agenda', entity_id: id });
}

function linha(r: NonNullable<ReturnType<typeof ler>['data']>) {
  return {
    titulo: r.titulo,
    inicio: r.inicio,
    fim: r.fim ?? null,
    local: r.local ?? null,
    notas: r.notas ?? null,
    estado: r.estado,
    contact_id: r.contacto ?? null,
    organisation_id: r.organizacao ?? null,
    deal_id: r.oportunidade ?? null,
  };
}

function revalidar(r: { contacto?: string; organizacao?: string; oportunidade?: string }) {
  revalidatePath('/admin/agenda');
  if (r.contacto) revalidatePath(`/admin/contactos/${r.contacto}`);
  if (r.organizacao) revalidatePath(`/admin/organizacoes/${r.organizacao}`);
  if (r.oportunidade) revalidatePath(`/admin/oportunidades/${r.oportunidade}`);
}

export async function criarReuniao(_: EstadoAgendaForm, form: FormData): Promise<EstadoAgendaForm> {
  const sessao = await requireRole(['admin', 'comercial']);
  const r = ler(form);
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const { data, error } = await sb
    .from('agenda')
    .insert({ ...linha(r.data), criado_por: sessao.userId })
    .select('id')
    .single();
  if (error || !data) {
    log.warn('agenda.criar', { outcome: 'failed', reason: error?.code ?? 'desconhecido' });
    return { ok: false, mensagem: error?.code === '42P01' ? 'Falta aplicar a migração 0030.' : 'Não foi possível marcar.' };
  }
  await auditar(sb, sessao.userId, 'agenda.criar', data.id);
  revalidar(r.data);
  return { ok: true, mensagem: 'Reunião marcada.' };
}

export async function editarReuniao(_: EstadoAgendaForm, form: FormData): Promise<EstadoAgendaForm> {
  const sessao = await requireRole(['admin', 'comercial']);
  const id = z.string().uuid().safeParse(form.get('id'));
  const r = ler(form);
  if (!id.success) return { ok: false, mensagem: 'Reunião inválida.' };
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? 'Dados inválidos.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const { error, count } = await sb.from('agenda').update(linha(r.data), { count: 'exact' }).eq('id', id.data);
  if (error || !count) {
    log.warn('agenda.editar', { outcome: 'failed', reason: error?.code ?? 'nao_encontrada' });
    return { ok: false, mensagem: 'Não foi possível guardar.' };
  }
  await auditar(sb, sessao.userId, 'agenda.editar', id.data);
  revalidar(r.data);
  return { ok: true, mensagem: 'Guardado.' };
}

export async function apagarReuniao(_: EstadoAgendaForm, form: FormData): Promise<EstadoAgendaForm> {
  const sessao = await requireRole(['admin', 'comercial']);
  const id = z.string().uuid().safeParse(form.get('id'));
  if (!id.success) return { ok: false, mensagem: 'Reunião inválida.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };
  const { error, count } = await sb.from('agenda').delete({ count: 'exact' }).eq('id', id.data);
  if (error || !count) return { ok: false, mensagem: 'Não foi possível apagar.' };
  await auditar(sb, sessao.userId, 'agenda.apagar', id.data);
  revalidatePath('/admin/agenda');
  return { ok: true, mensagem: 'Apagada.' };
}
