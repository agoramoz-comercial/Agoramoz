import 'server-only';
import { createSessionClient } from '@/lib/auth/client';
import type { EstadoExecucao } from './execucao';
import type { EstadoIntegracao, IdIntegracao } from './integracoes';

/**
 * OMX-DATA — Leituras do Modo avançado. Se a 0046 ainda não foi aplicada, a
 * tabela não existe (42P01 / PGRST205): devolve-se `tabelasExistem: false` e
 * os ecrãs mostram «SEM DADOS» em vez de números inventados.
 */

type Sb = Awaited<ReturnType<typeof createSessionClient>>;

export const semTabela = (codigo: string | undefined) => codigo === '42P01' || codigo === 'PGRST205' || codigo === 'PGRST202';

export async function contar(sb: Sb, tabela: string, eq?: readonly [string, string]): Promise<number | null> {
  const base = sb.from(tabela).select('*', { count: 'exact', head: true });
  const { count, error } = await (eq ? base.eq(eq[0], eq[1]) : base);
  return error ? null : (count ?? 0);
}

export interface Visao {
  tabelasExistem: boolean;
  agentes: number | null;
  porEstadoExec: Partial<Record<EstadoExecucao, number>>;
  totalExec: number | null;
  aprovacoesPendentes: number | null;
  integracoes: Partial<Record<IdIntegracao, EstadoIntegracao>>;
  integracoesVerificadas: number;
  oportunidades: number | null;
  propostas: number | null;
}

export async function carregarVisao(): Promise<Visao> {
  const sb = await createSessionClient();
  const sonda = await sb.from('omega_execucoes').select('estado').limit(1000);
  const tabelasExistem = !semTabela(sonda.error?.code);
  const porEstadoExec: Partial<Record<EstadoExecucao, number>> = {};
  for (const l of (sonda.data ?? []) as { estado: EstadoExecucao }[]) porEstadoExec[l.estado] = (porEstadoExec[l.estado] ?? 0) + 1;
  const [agentes, aprovacoesPendentes, ints, oportunidades, propostas] = await Promise.all([
    tabelasExistem ? contar(sb, 'omega_agentes') : null,
    tabelasExistem ? contar(sb, 'omega_aprovacoes', ['estado', 'PENDENTE']) : null,
    tabelasExistem ? sb.from('omega_integracoes').select('id, estado') : null,
    contar(sb, 'deals'),
    contar(sb, 'propostas'),
  ]);
  const integracoes: Partial<Record<IdIntegracao, EstadoIntegracao>> = {};
  for (const l of (ints?.data ?? []) as { id: IdIntegracao; estado: EstadoIntegracao }[]) integracoes[l.id] = l.estado;
  return {
    tabelasExistem,
    agentes,
    porEstadoExec,
    totalExec: tabelasExistem && !sonda.error ? (sonda.data?.length ?? 0) : null,
    aprovacoesPendentes,
    integracoes,
    integracoesVerificadas: Object.keys(integracoes).length,
    oportunidades,
    propostas,
  };
}
