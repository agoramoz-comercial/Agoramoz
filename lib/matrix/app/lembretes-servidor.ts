import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SITE } from '@/content/site';
import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';
import { resumoSemana } from './painel';
import { pessoaDe } from './supabase';
import { diaNoFuso, inicioSemana, somarDias } from './validacao';
import {
  devidos,
  diarioTemConteudo,
  ligacaoCancelar,
  montarLembrete,
  type ConteudoDiario,
  type ConteudoSemanal,
  type Preferencia,
  type TipoCancelar,
  type TipoLembrete,
} from './lembretes';

/**
 * MATRIX-25 — Corrida dos lembretes (chamada pelo cron, com a chave de serviço).
 * Lê só quem ligou os lembretes; cada leitura filtra por `owner_id`.
 */

const BASE = SITE.url.replace(/\/$/, '');

export function chaveCancelar(): string | null {
  return serverEnv().SUPABASE_SERVICE_ROLE_KEY ?? null;
}

async function enviar(para: string, m: { assunto: string; html: string; text: string }, cancelarUm: string, tipo: TipoLembrete) {
  const env = serverEnv();
  if (!env.RESEND_API_KEY) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [para],
        reply_to: env.EMAIL_REPLY_TO,
        subject: m.assunto,
        html: m.html,
        text: m.text,
        // Cancelamento num clique (RFC 8058): o cliente de e-mail faz POST a este URL.
        headers: { 'List-Unsubscribe': `<${cancelarUm}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        tags: [{ name: 'tipo', value: `matrix-lembrete-${tipo}` }],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

async function conteudoDiario(db: SupabaseClient, uid: string, hoje: string): Promise<ConteudoDiario | null> {
  const [t, h] = await Promise.all([
    db.from('matrix_tarefas').select('titulo,data').eq('owner_id', uid).is('feita_em', null).or(`data.is.null,data.lte.${hoje}`).order('data', { ascending: true, nullsFirst: false }).limit(10),
    db.from('matrix_habitos').select('id', { count: 'exact', head: true }).eq('owner_id', uid).eq('activo', true),
  ]);
  if (t.error || h.error) return null;
  return {
    tarefas: (t.data ?? []).map((x: { titulo: string; data: string | null }) => ({ titulo: x.titulo, atrasada: x.data !== null && x.data < hoje })),
    habitos: h.count ?? 0,
  };
}

async function conteudoSemanal(db: SupabaseClient, uid: string, hoje: string, fuso: string): Promise<ConteudoSemanal | null> {
  const semana = inicioSemana(hoje);
  const [t, h, g] = await Promise.all([
    db.from('matrix_tarefas').select('feita_em').eq('owner_id', uid).gte('feita_em', `${somarDias(semana, -1)}T00:00:00Z`).limit(5000),
    db.from('matrix_habitos').select('vezes_semana,activo').eq('owner_id', uid).eq('activo', true).limit(100),
    db.from('matrix_habitos_registos').select('dia').eq('owner_id', uid).gte('dia', semana).lte('dia', somarDias(semana, 6)).limit(1000),
  ]);
  if (t.error || h.error || g.error) return null;
  return resumoSemana({ tarefas: t.data ?? [], habitos: h.data ?? [], registos: g.data ?? [] }, semana, (iso) => diaNoFuso(new Date(iso), fuso));
}

export async function correrLembretes(db: SupabaseClient, agora = new Date()) {
  const chave = chaveCancelar();
  const contagem = { pessoas: 0, enviados: 0, falhados: 0, saltados: 0 };
  if (!chave) return contagem;
  const { data, error } = await db
    .from('matrix_preferencias')
    .select('owner_id,lembrete_diario,lembrete_semanal,ultimo_diario,ultimo_semanal')
    .or('lembrete_diario.eq.true,lembrete_semanal.eq.true')
    .limit(1000);
  if (error) {
    log.error('matrix.lembretes', { errorCode: error.code ?? 'erro', outcome: 'failed' });
    return contagem;
  }
  for (const p of (data ?? []) as Preferencia[]) {
    contagem.pessoas++;
    const u = await db.auth.admin.getUserById(p.owner_id);
    const user = u.data.user;
    // Só contas públicas confirmadas.
    if (!user?.email || user.app_metadata?.publico !== true || !user.email_confirmed_at) {
      contagem.saltados++;
      continue;
    }
    const pessoa = pessoaDe(user);
    const hoje = diaNoFuso(agora, pessoa.fuso);
    for (const tipo of devidos(p, hoje)) {
      const conteudo = tipo === 'diario' ? await conteudoDiario(db, p.owner_id, hoje) : await conteudoSemanal(db, p.owner_id, hoje, pessoa.fuso);
      if (!conteudo) {
        contagem.falhados++;
        continue;
      }
      let ok = true;
      if (tipo === 'semanal' || diarioTemConteudo(conteudo as ConteudoDiario)) {
        const cancelar = ligacaoCancelar(BASE, chave, p.owner_id, tipo as TipoCancelar);
        const cancelarUm = ligacaoCancelar(BASE, chave, p.owner_id, tipo as TipoCancelar, '/api/matrix/cancelar');
        const m = montarLembrete(tipo, pessoa.idioma, pessoa.nome, conteudo, { painel: `${BASE}/matrix/app`, cancelar });
        ok = await enviar(pessoa.email, m, cancelarUm, tipo);
        contagem[ok ? 'enviados' : 'falhados']++;
      } else contagem.saltados++;
      if (ok) {
        await db
          .from('matrix_preferencias')
          .update(tipo === 'diario' ? { ultimo_diario: hoje } : { ultimo_semanal: hoje })
          .eq('owner_id', p.owner_id);
      }
    }
  }
  log.info('matrix.lembretes', { outcome: 'done', ...contagem });
  return contagem;
}

/** Desliga um lembrete (ou todos) a partir de um link assinado. */
export async function desligarLembrete(db: SupabaseClient, uid: string, tipo: TipoCancelar): Promise<boolean> {
  const mudanca =
    tipo === 'diario' ? { lembrete_diario: false } : tipo === 'semanal' ? { lembrete_semanal: false } : { lembrete_diario: false, lembrete_semanal: false };
  const { error } = await db.from('matrix_preferencias').update(mudanca).eq('owner_id', uid);
  return !error;
}
