import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Idioma } from '@/content/types';
import { inicioSemana } from './validacao';

/**
 * MATRIX-24 — Lembretes por e-mail (opt-in). Parte pura: quem recebe o quê,
 * o texto, e a assinatura do link de cancelamento. O envio e a base ficam na
 * rota do cron (app/api/matrix/lembretes).
 */

export type TipoLembrete = 'diario' | 'semanal';
export type TipoCancelar = TipoLembrete | 'todos';

export interface Preferencia {
  owner_id: string;
  lembrete_diario: boolean;
  lembrete_semanal: boolean;
  ultimo_diario: string | null;
  ultimo_semanal: string | null;
}

/**
 * O que cabe a esta pessoa hoje (`hoje` = dia no fuso dela). Diário: uma vez
 * por dia. Semanal: ao domingo, uma vez por semana. Nunca sem consentimento.
 */
export function devidos(p: Preferencia, hoje: string): TipoLembrete[] {
  const saida: TipoLembrete[] = [];
  if (p.lembrete_diario && p.ultimo_diario !== hoje) saida.push('diario');
  const domingo = new Date(`${hoje}T00:00:00Z`).getUTCDay() === 0;
  if (p.lembrete_semanal && domingo && (p.ultimo_semanal === null || p.ultimo_semanal < inicioSemana(hoje))) saida.push('semanal');
  return saida;
}

// ── Link de cancelamento assinado (HMAC), válido sem sessão ─────────────────

export function assinar(chave: string, uid: string, tipo: TipoCancelar): string {
  return createHmac('sha256', chave).update(`matrix-cancelar:${uid}:${tipo}`).digest('base64url');
}

export function assinaturaValida(chave: string, uid: string, tipo: string, assinatura: string): tipo is TipoCancelar {
  if (!['diario', 'semanal', 'todos'].includes(tipo)) return false;
  const esperada = Buffer.from(assinar(chave, uid, tipo as TipoCancelar));
  const dada = Buffer.from(assinatura);
  return esperada.length === dada.length && timingSafeEqual(esperada, dada);
}

export function ligacaoCancelar(base: string, chave: string, uid: string, tipo: TipoCancelar, caminho = '/matrix/cancelar'): string {
  const q = new URLSearchParams({ u: uid, t: tipo, s: assinar(chave, uid, tipo) });
  return `${base}${caminho}?${q.toString()}`;
}

// ── Texto ──────────────────────────────────────────────────────────────────

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface ConteudoDiario {
  tarefas: { titulo: string; atrasada: boolean }[];
  habitos: number;
}
export interface ConteudoSemanal {
  tarefas_feitas: number;
  habitos_feitos: number;
  habitos_meta: number;
}

const T = {
  diario: {
    pt: { assunto: 'A sua missão de hoje', titulo: 'Missão de hoje', habitos: (n: number) => `${n} hábito(s) para marcar hoje.`, vazio: 'Sem tarefas para hoje.', atrasada: 'atrasada', botao: 'Abrir o painel' },
    en: { assunto: "Today's mission", titulo: "Today's mission", habitos: (n: number) => `${n} habit(s) to tick today.`, vazio: 'No tasks for today.', atrasada: 'overdue', botao: 'Open dashboard' },
  },
  semanal: {
    pt: { assunto: 'Hora da revisão da semana', titulo: 'Revisão da semana', corpo: (c: ConteudoSemanal) => `Esta semana concluiu ${c.tarefas_feitas} tarefa(s) e marcou ${c.habitos_feitos} de ${c.habitos_meta} dias de hábito. Dez minutos para fechar a semana: o que correu bem, o que travou e o foco seguinte.`, botao: 'Fazer a revisão' },
    en: { assunto: 'Time for your weekly review', titulo: 'Weekly review', corpo: (c: ConteudoSemanal) => `This week you completed ${c.tarefas_feitas} task(s) and logged ${c.habitos_feitos} of ${c.habitos_meta} habit days. Ten minutes to close the week: what went well, what got in the way and the next focus.`, botao: 'Do the review' },
  },
  rodape: {
    pt: (l: string) => ['Recebe isto porque ligou os lembretes na sua conta.', 'Desligar este lembrete', l],
    en: (l: string) => ['You get this because you turned on reminders in your account.', 'Turn off this reminder', l],
  },
} as const;

function moldura(idioma: Idioma, titulo: string, corpoHtml: string, botao: string, ligacao: string, cancelar: string) {
  const [porque, desligar] = T.rodape[idioma](cancelar);
  return `<!doctype html><html lang="${idioma}"><body style="margin:0;background:#ededeb;font-family:Inter,Arial,sans-serif;color:#0a0a0b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff">
<tr><td style="background:#0a0a0b;color:#ededeb;padding:24px 32px;font-size:13px;letter-spacing:.16em;text-transform:uppercase">Made In Mindset</td></tr>
<tr><td style="padding:32px">
<h1 style="margin:0 0 16px;font-size:24px">${escapar(titulo)}</h1>
${corpoHtml}
<p style="margin:24px 0"><a href="${escapar(ligacao)}" style="display:inline-block;background:#e22a00;color:#ffffff;padding:14px 24px;text-decoration:none;font-weight:600">${escapar(botao)}</a></p>
<p style="margin:24px 0 0;font-size:12px;color:#5c5c63">${escapar(porque)} <a href="${escapar(cancelar)}" style="color:#5c5c63">${escapar(desligar)}</a></p>
</td></tr></table></td></tr></table></body></html>`;
}

export function montarLembrete(
  tipo: TipoLembrete,
  idioma: Idioma,
  nome: string,
  conteudo: ConteudoDiario | ConteudoSemanal,
  ligacoes: { painel: string; cancelar: string },
): { assunto: string; html: string; text: string } {
  const ola = idioma === 'en' ? `Hello ${nome},` : `Olá ${nome},`;
  const [porque, desligar] = T.rodape[idioma](ligacoes.cancelar);
  if (tipo === 'diario') {
    const x = T.diario[idioma];
    const c = conteudo as ConteudoDiario;
    const linhas = c.tarefas.map((t) => `${t.titulo}${t.atrasada ? ` (${x.atrasada})` : ''}`);
    const lista = linhas.length
      ? `<ul style="margin:0 0 12px;padding-left:20px;font-size:15px;line-height:1.7">${linhas.map((l) => `<li>${escapar(l)}</li>`).join('')}</ul>`
      : `<p style="margin:0 0 12px;font-size:15px">${escapar(x.vazio)}</p>`;
    const habitos = c.habitos > 0 ? `<p style="margin:0;font-size:15px">${escapar(x.habitos(c.habitos))}</p>` : '';
    const html = moldura(idioma, x.titulo, `<p style="margin:0 0 12px;font-size:15px">${escapar(ola)}</p>${lista}${habitos}`, x.botao, `${ligacoes.painel}#hoje`, ligacoes.cancelar);
    const text = [x.titulo, '', ola, '', ...(linhas.length ? linhas.map((l) => `- ${l}`) : [x.vazio]), c.habitos > 0 ? x.habitos(c.habitos) : '', '', `${ligacoes.painel}#hoje`, '', `${porque} ${desligar}: ${ligacoes.cancelar}`].join('\n');
    return { assunto: x.assunto, html, text };
  }
  const x = T.semanal[idioma];
  const corpo = x.corpo(conteudo as ConteudoSemanal);
  const html = moldura(idioma, x.titulo, `<p style="margin:0 0 12px;font-size:15px">${escapar(ola)}</p><p style="margin:0;font-size:15px;line-height:1.6">${escapar(corpo)}</p>`, x.botao, `${ligacoes.painel}#revisao`, ligacoes.cancelar);
  const text = [x.titulo, '', ola, '', corpo, '', `${ligacoes.painel}#revisao`, '', `${porque} ${desligar}: ${ligacoes.cancelar}`].join('\n');
  return { assunto: x.assunto, html, text };
}

/** Só vale a pena o diário quando há algo para hoje. */
export function diarioTemConteudo(c: ConteudoDiario): boolean {
  return c.tarefas.length > 0 || c.habitos > 0;
}
