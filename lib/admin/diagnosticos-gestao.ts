/**
 * RECICLA-DIAG-01 — Cancelar, apagar e recuperar diagnósticos (0047).
 * Vocabulário e regras puras, partilhadas pelo ecrã, pela acção e pelos testes.
 * A base volta a verificar tudo: isto só decide o que se mostra.
 */
export const MOTIVOS_CANCELAR = {
  teste: 'Teste',
  duplicado: 'Duplicado',
  sem_interesse: 'Sem interesse',
  outro: 'Outro',
} as const;
export type MotivoCancelar = keyof typeof MOTIVOS_CANCELAR;

export const ACCOES_DIAGNOSTICO = ['cancelar', 'repor', 'apagar', 'recuperar', 'eliminar'] as const;
export type AccaoDiagnostico = (typeof ACCOES_DIAGNOSTICO)[number];

/** Dias que o painel promete antes de sugerir eliminar. Não há limpeza automática. */
export const DIAS_RECICLAGEM = 30;
export const PALAVRA_ELIMINAR = 'ELIMINAR';
export const MAXIMO_LOTE = 100;

export const CANCELADOS = 'cancelados';
export const RECICLAGEM = 'reciclagem';
export type VistaDiagnosticos = 'activos' | typeof CANCELADOS | typeof RECICLAGEM;

/** O que cada papel pode fazer em cada vista, pela ordem dos botões. */
export function accoesDaVista(vista: VistaDiagnosticos, papel: string): AccaoDiagnostico[] {
  const admin = papel === 'admin';
  if (!admin && papel !== 'comercial') return [];
  if (vista === RECICLAGEM) return admin ? ['recuperar', 'eliminar'] : [];
  return [vista === CANCELADOS ? 'repor' : 'cancelar', ...(admin ? (['apagar'] as const) : [])];
}

export function diasRestantes(apagadoEm: string, agora = Date.now()): number {
  return Math.max(0, DIAS_RECICLAGEM - Math.floor((agora - Date.parse(apagadoEm)) / 86_400_000));
}

const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;

/** A confirmação mostrada depois da acção, com os números que a base devolveu. */
export function mensagemFeito(accao: AccaoDiagnostico, feitos: number, oportunidades: number, mantidas: number): string {
  const d = {
    cancelar: `${n(feitos, 'diagnóstico cancelado', 'diagnósticos cancelados')}.`,
    repor: `${n(feitos, 'diagnóstico reposto', 'diagnósticos repostos')} na lista.`,
    apagar: `${n(feitos, 'diagnóstico passou', 'diagnósticos passaram')} para a reciclagem.`,
    recuperar: `${n(feitos, 'diagnóstico recuperado', 'diagnósticos recuperados')}.`,
    eliminar: `${n(feitos, 'diagnóstico eliminado', 'diagnósticos eliminados')} de vez.`,
  }[accao];
  const o = oportunidades > 0 ? ` Com ${n(oportunidades, 'oportunidade', 'oportunidades')} do Pipeline.` : '';
  const m =
    mantidas > 0
      ? ` ${n(mantidas, 'oportunidade ficou', 'oportunidades ficaram')} no Pipeline (ganhas, ou com proposta, factura ou encomenda).`
      : '';
  return d + o + m;
}

/** `ok=apagar.2.1.0` no URL: só números e acções conhecidas viram texto. */
export function lerFeito(ok: string | undefined): string | null {
  const m = /^([a-z]+)\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ok ?? '');
  if (!m || !ACCOES_DIAGNOSTICO.includes(m[1] as AccaoDiagnostico)) return null;
  return mensagemFeito(m[1] as AccaoDiagnostico, Number(m[2]), Number(m[3]), Number(m[4]));
}
