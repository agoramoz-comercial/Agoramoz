import type { SupabaseClient } from '@supabase/supabase-js';
import { SECTOR_LABELS, SOLUTIONS } from '@/content/registry';

/**
 * AG-FACTOS-01 — O que os agentes sabem sempre sobre a AGORAMOZ: o catálogo
 * de serviços (o mesmo do site), os setores-alvo, e contagens reais do CRM e
 * da equipa. Só agregados: nenhum nome, e-mail ou telefone sai daqui.
 */

export function catalogoServicos(): string {
  const servicos = Object.values(SOLUTIONS)
    .map((s) => `- ${s.label}: ${s.short}`)
    .join('\n');
  const setores = Object.values(SECTOR_LABELS).join('; ');
  return `SERVIÇOS DA AGORAMOZ (www.agoramoz.com/solucoes):\n${servicos}\nSETORES-ALVO: ${setores}.`;
}

export interface ResumoCrm {
  organizacoes: number;
  pessoas: number;
  decisores: number;
  equipa: number;
  porSetor: [string, number][];
  porCidade: [string, number][];
}

export async function resumoCrm(sb: SupabaseClient): Promise<ResumoCrm | null> {
  const [orgs, pessoas, decisores, equipa] = await Promise.all([
    sb.from('organisations').select('sector, cidade').limit(10_000),
    sb.from('contacts').select('id', { count: 'exact', head: true }),
    sb.from('contacts').select('id', { count: 'exact', head: true }).eq('papel', 'decisor'),
    sb.from('profiles').select('id', { count: 'exact', head: true }).is('removido_em', null).is('convite_em', null),
  ]);
  if (orgs.error) return null;
  const linhas = (orgs.data ?? []) as { sector: string | null; cidade: string | null }[];
  const contar = (f: (l: (typeof linhas)[number]) => string | null) => {
    const m = new Map<string, number>();
    for (const l of linhas) {
      const k = f(l)?.trim() || 'sem dado';
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 10);
  };
  return {
    organizacoes: linhas.length,
    pessoas: pessoas.count ?? 0,
    decisores: decisores.count ?? 0,
    equipa: equipa.count ?? 0,
    porSetor: contar((l) => l.sector),
    porCidade: contar((l) => l.cidade),
  };
}

export function textoResumoCrm(r: ResumoCrm | null): string {
  if (!r) return 'CRM: não foi possível ler agora.';
  const lista = (xs: [string, number][]) => xs.map(([k, n]) => `${k} ${n}`).join('; ');
  return [
    `CRM AGORAMOZ (contagens reais de hoje): ${r.organizacoes} organizações, ${r.pessoas} pessoas, ${r.decisores} decisores identificados; equipa com ${r.equipa} contas na consola.`,
    `Organizações por setor: ${lista(r.porSetor)}.`,
    `Organizações por cidade: ${lista(r.porCidade)}.`,
  ].join('\n');
}

export async function factosDaCasa(sb: SupabaseClient): Promise<string> {
  return `FACTOS DA CASA\n${catalogoServicos()}\n${textoResumoCrm(await resumoCrm(sb))}`;
}
