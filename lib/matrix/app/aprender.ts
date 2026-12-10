import { somarDias } from './validacao';

/**
 * MATRIX-40 — Aprendizagem (Fase 3). Puro: repetição espaçada SM-2 e ritmo de
 * estudo. Só contagens e datas do que a pessoa registou.
 */

export interface EstadoCartao {
  repeticoes: number;
  intervalo: number; // dias
  facilidade: number; // SM-2 × 100 (250 = 2,5)
}

/** Notas da revisão: 0 errei, 3 difícil, 4 bem, 5 fácil. */
export const NOTAS = [0, 3, 4, 5] as const;
export type Nota = (typeof NOTAS)[number];

/**
 * SM-2 (Wozniak, 1990): nota < 3 recomeça; senão 1 dia, 6 dias, depois
 * intervalo × facilidade. A facilidade nunca desce de 1,3.
 */
export function sm2(e: EstadoCartao, nota: Nota, hoje: string): EstadoCartao & { proxima: string } {
  const f = Math.max(130, Math.round(e.facilidade + (10 - (5 - nota) * (8 + (5 - nota) * 2))));
  let repeticoes: number;
  let intervalo: number;
  if (nota < 3) {
    repeticoes = 0;
    intervalo = 1;
  } else {
    repeticoes = e.repeticoes + 1;
    intervalo = repeticoes === 1 ? 1 : repeticoes === 2 ? 6 : Math.round(e.intervalo * (f / 100));
  }
  intervalo = Math.min(intervalo, 36500);
  return { repeticoes, intervalo, facilidade: Math.min(500, f), proxima: somarDias(hoje, intervalo) };
}

/** Ritmo para acabar a tempo: unidades por dia, contando hoje. `null` sem data ou já acabado. */
export function ritmoNecessario(m: { total: number; feito: number; data_alvo: string | null }, hoje: string): number | null {
  const falta = m.total - m.feito;
  if (!m.data_alvo || falta <= 0) return null;
  const dias = Math.round((Date.parse(`${m.data_alvo}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / 86_400_000) + 1;
  if (dias <= 0) return falta; // atrasado: tudo o que falta
  return Math.ceil(falta / dias);
}

/** Dias seguidos com estudo, a terminar hoje ou ontem (hoje ainda pode vir). */
export function diasSeguidos(dias: string[], hoje: string): number {
  const conjunto = new Set(dias);
  let d = conjunto.has(hoje) ? hoje : somarDias(hoje, -1);
  let n = 0;
  while (conjunto.has(d)) {
    n++;
    d = somarDias(d, -1);
  }
  return n;
}

/** Minutos por dia nos últimos 7 dias (do mais antigo para hoje). */
export function minutosSemana(sessoes: { dia: string; minutos: number }[], hoje: string): { dia: string; minutos: number }[] {
  return Array.from({ length: 7 }, (_, i) => somarDias(hoje, i - 6)).map((dia) => ({
    dia,
    minutos: sessoes.filter((s) => s.dia === dia).reduce((a, s) => a + s.minutos, 0),
  }));
}
