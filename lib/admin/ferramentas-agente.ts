import type { SupabaseClient } from '@supabase/supabase-js';
import { serverEnv } from '@/lib/config/env';
import { pesquisarNaWeb } from '@/lib/ia/kimi-pesquisa';
import { log } from '@/lib/log/logger';
import { pedePaginasAmarelas, pesquisarPA, termosDaPergunta } from '@/lib/pesquisa/paginas-amarelas';
import { factosDaCasa } from './factos-casa';

/**
 * FER-00 — As ferramentas de um agente, corridas no servidor ANTES do motor
 * (seja NVIDIA, Mesa ou Kimi): factos da casa, organizações já no CRM,
 * Páginas Amarelas (quando o pedido as nomeia) e pesquisa na web pelo Kimi.
 * O agente recebe os resultados como dados; nada se escreve nem se envia.
 */

export interface ResultadoFerramentas {
  readonly contexto: string;
  readonly fontes: { titulo: string; url: string }[];
  readonly usadas: string[];
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\b(lda|limitada|sa|sarl|ltd)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export async function correrFerramentas(sb: SupabaseClient, pergunta: string, contextoEcra: string): Promise<ResultadoFerramentas> {
  const env = serverEnv();
  const usadas = ['factos da casa'];
  const fontes: { titulo: string; url: string }[] = [];
  const blocos: string[] = [];

  const querPA = pedePaginasAmarelas(pergunta);
  const [factos, orgs, pa, web] = await Promise.all([
    factosDaCasa(sb),
    sb.from('organisations').select('name, sector, cidade').order('created_at', { ascending: false }).limit(400),
    querPA ? pesquisarPA(termosDaPergunta(pergunta)) : Promise.resolve(null),
    env.KIMI_API_KEY
      ? pesquisarNaWeb({ chave: env.KIMI_API_KEY, modelo: env.KIMI_MODEL, baseUrl: env.KIMI_BASE_URL }, pergunta, contextoEcra)
      : Promise.resolve(null),
  ]);
  blocos.push(factos);

  const noCrm = new Set(((orgs.data ?? []) as { name: string }[]).map((o) => norm(o.name)));
  if (orgs.data?.length) {
    usadas.push('CRM');
    const lista = (orgs.data as { name: string; sector: string | null; cidade: string | null }[])
      .slice(0, 150)
      .map((o) => `${o.name}${o.sector ? ` (${o.sector}` : ' ('}${o.cidade ? `, ${o.cidade}` : ''})`)
      .join('; ');
    blocos.push(`ORGANIZAÇÕES JÁ NO CRM (${orgs.data.length}, as mais recentes): ${lista}`);
  }

  if (pa) {
    usadas.push('Páginas Amarelas');
    const linhas = pa.empresas
      .slice(0, 120)
      .map((e) => `- ${e.nome} | categoria: ${e.categoria} | ${noCrm.has(norm(e.nome)) ? 'JÁ NO CRM' : 'nova'} | ${e.url}`);
    blocos.push(
      `PÁGINAS AMARELAS DE MOÇAMBIQUE (pesquisa feita agora, ${pa.empresas.length} empresas; termos: ${termosDaPergunta(pergunta).join(', ')}` +
        `${pa.falhas.length ? `; sem resposta para: ${pa.falhas.join(', ')}` : ''}):\n${linhas.join('\n') || '(nenhum resultado)'}`,
    );
    fontes.push({ titulo: 'Páginas Amarelas de Moçambique', url: 'https://www.paginasamarelas.co.mz' });
  }

  if (web) {
    usadas.push('pesquisa web');
    blocos.push(`PESQUISA NA WEB (notas do investigador, com URL):\n${web.texto}`);
    fontes.push(...web.fontes);
  } else if (env.KIMI_API_KEY) blocos.push('PESQUISA NA WEB: falhou ou não devolveu nada desta vez.');

  log.info('agentes.ferramentas', { outcome: 'accepted', reason: usadas.join('+') });
  return { contexto: `FERRAMENTAS USADAS: ${usadas.join(', ')}\n\n${blocos.join('\n\n')}`, fontes, usadas };
}
