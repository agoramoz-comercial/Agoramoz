import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { factosDaCasa } from '@/lib/admin/factos-casa';
import { serverEnv } from '@/lib/config/env';
import { dbAdmin } from '@/lib/db/client';
import { pesquisarNaWeb } from '@/lib/ia/kimi-pesquisa';
import { pesquisarPA } from '@/lib/pesquisa/paginas-amarelas';
import { cenarios, crescimentoNecessario, economiaUnitaria, lucroLiquido, metaReversa, pontoEquilibrio, type Calculo } from './calculos';

/**
 * N3-FER-01 — As ferramentas que um agente de nível 3 ESCOLHE chamar.
 * Três classes, e nenhuma escreve nem envia:
 *  - leitura: dados da casa, com o cliente da sessão (RLS) — o agente vê o
 *    que a pessoa que pergunta pode ver; a Loja (sem RLS para a equipa) só
 *    para administradores;
 *  - cálculo: as calculadoras do ZABATAINA (`calculos.ts`);
 *  - pesquisa: web (Kimi) e Páginas Amarelas.
 * Os argumentos vêm do modelo: são validados por zod antes de correr.
 */

export interface ContextoFerramenta {
  readonly sb: SupabaseClient;
  readonly papel: string;
  readonly pergunta: string;
}

export interface SaidaFerramenta {
  readonly texto: string;
  readonly fontes?: readonly { titulo: string; url: string }[];
}

export interface Ferramenta {
  readonly id: string;
  readonly classe: 'leitura' | 'calculo' | 'pesquisa';
  readonly descricao: string;
  /** Os argumentos, descritos para o modelo. */
  readonly argumentos: string;
  readonly esquema: z.ZodType;
  readonly correr: (ctx: ContextoFerramenta, args: never) => Promise<SaidaFerramenta>;
}

const num = z.coerce.number().finite();
const pos = num.positive();
const taxa = num.gt(0).lte(1);
const triplaOuNum = z.union([num, z.array(num).min(1).max(3)]);
const calc = (c: Calculo): SaidaFerramenta => ({ texto: `${c.titulo} [ESTIMATE: depende das entradas]\n${c.linhas.join('\n')}` });

function def<S extends z.ZodType>(
  f: Omit<Ferramenta, 'esquema' | 'correr'> & { esquema: S; correr: (ctx: ContextoFerramenta, a: z.infer<S>) => Promise<SaidaFerramenta> },
): Ferramenta {
  return f as unknown as Ferramenta;
}

export const FERRAMENTAS: readonly Ferramenta[] = [
  def({
    id: 'factos_casa',
    classe: 'leitura',
    descricao: 'Catálogo de serviços AGORAMOZ e resumo do CRM (contactos, oportunidades por fase).',
    argumentos: '{}',
    esquema: z.object({}).passthrough(),
    correr: async (ctx) => ({ texto: await factosDaCasa(ctx.sb) }),
  }),
  def({
    id: 'crm_pipeline',
    classe: 'leitura',
    descricao: 'Oportunidades abertas e fechadas por fase: número, valor total por moeda e quantas estão paradas há mais de 14 dias.',
    argumentos: '{}',
    esquema: z.object({}).passthrough(),
    correr: async (ctx) => {
      const { data, error } = await ctx.sb.from('deals').select('stage, valor, moeda, fase_desde').is('arquivado_em', null).limit(5000);
      if (error) return { texto: 'PIPELINE: não foi possível ler (sem permissão ou erro).' };
      const limite = Date.now() - 14 * 86_400_000;
      const fases = new Map<string, { n: number; parados: number; valor: Map<string, number> }>();
      for (const d of (data ?? []) as { stage: string; valor: number | null; moeda: string | null; fase_desde: string | null }[]) {
        const f = fases.get(d.stage) ?? { n: 0, parados: 0, valor: new Map() };
        f.n += 1;
        if (d.fase_desde && Date.parse(d.fase_desde) < limite && d.stage !== 'ganho' && d.stage !== 'perdido') f.parados += 1;
        if (d.valor) f.valor.set(d.moeda ?? '?', (f.valor.get(d.moeda ?? '?') ?? 0) + Number(d.valor));
        fases.set(d.stage, f);
      }
      const linhas = [...fases].map(
        ([s, f]) =>
          `- ${s}: ${f.n} oportunidades${f.parados ? ` (${f.parados} paradas >14 dias)` : ''}; valor ${[...f.valor].map(([m, v]) => `${Math.round(v)} ${m}`).join(' + ') || 'sem valor registado'}`,
      );
      return { texto: `PIPELINE [VERIFIED: base de dados, agora]\n${linhas.join('\n') || '(sem oportunidades)'}` };
    },
  }),
  def({
    id: 'crm_organizacoes',
    classe: 'leitura',
    descricao: 'Procura organizações no CRM por nome ou sector (ou as mais recentes sem procura).',
    argumentos: '{"procura": "texto opcional"}',
    esquema: z.object({ procura: z.string().trim().max(80).optional() }),
    correr: async (ctx, a) => {
      let q = ctx.sb.from('organisations').select('name, sector, cidade, size_band, colaboradores').is('arquivado_em', null);
      if (a.procura) {
        const t = a.procura.replace(/[%_,()]/g, ' ');
        q = q.or(`name.ilike.%${t}%,sector.ilike.%${t}%`);
      }
      const { data, error } = await q.order('created_at', { ascending: false }).limit(40);
      if (error) return { texto: 'ORGANIZAÇÕES: não foi possível ler.' };
      const l = ((data ?? []) as { name: string; sector: string | null; cidade: string | null; size_band: string | null }[]).map(
        (o) => `- ${o.name}${o.sector ? ` · ${o.sector}` : ''}${o.cidade ? ` · ${o.cidade}` : ''}${o.size_band ? ` · ${o.size_band}` : ''}`,
      );
      return { texto: `ORGANIZAÇÕES NO CRM${a.procura ? ` («${a.procura}»)` : ''} [VERIFIED]\n${l.join('\n') || '(nenhuma)'}` };
    },
  }),
  def({
    id: 'facturacao_pendente',
    classe: 'leitura',
    descricao: 'Oportunidades ganhas que ainda não foram facturadas (número e valor).',
    argumentos: '{}',
    esquema: z.object({}).passthrough(),
    correr: async (ctx) => {
      const [g, f] = await Promise.all([
        ctx.sb.from('deals').select('id, valor, moeda').eq('stage', 'ganho').is('arquivado_em', null).limit(5000),
        ctx.sb.from('facturacao').select('deal_id').eq('estado', 'facturada').limit(5000),
      ]);
      if (g.error || f.error) return { texto: 'FACTURAÇÃO: não foi possível ler (sem permissão ou erro).' };
      const feitas = new Set(((f.data ?? []) as { deal_id: string }[]).map((x) => x.deal_id));
      const pend = ((g.data ?? []) as { id: string; valor: number | null; moeda: string | null }[]).filter((d) => !feitas.has(d.id));
      const total = new Map<string, number>();
      for (const d of pend) if (d.valor) total.set(d.moeda ?? '?', (total.get(d.moeda ?? '?') ?? 0) + Number(d.valor));
      return {
        texto: `A FACTURAR [VERIFIED]: ${pend.length} oportunidades ganhas por facturar; valor ${[...total].map(([m, v]) => `${Math.round(v)} ${m}`).join(' + ') || 'sem valor registado'}.`,
      };
    },
  }),
  def({
    id: 'loja_vendas',
    classe: 'leitura',
    descricao: 'Vendas da Loja de skills (PayPal): encomendas pagas, reembolsadas e receita por produto.',
    argumentos: '{}',
    esquema: z.object({}).passthrough(),
    correr: async (ctx) => {
      if (ctx.papel !== 'admin') return { texto: 'LOJA: só administradores vêem as vendas.' };
      const db = dbAdmin();
      if (!db) return { texto: 'LOJA: base de dados indisponível.' };
      const { data, error } = await db.from('loja_encomendas').select('produto_id, valor_cents, estado').in('estado', ['paga', 'reembolsada']).limit(5000);
      if (error) return { texto: 'LOJA: não foi possível ler.' };
      const p = new Map<string, { pagas: number; reemb: number; cents: number }>();
      for (const e of (data ?? []) as { produto_id: string; valor_cents: number; estado: string }[]) {
        const x = p.get(e.produto_id) ?? { pagas: 0, reemb: 0, cents: 0 };
        if (e.estado === 'paga') {
          x.pagas += 1;
          x.cents += e.valor_cents;
        } else x.reemb += 1;
        p.set(e.produto_id, x);
      }
      const l = [...p].map(([id, x]) => `- ${id}: ${x.pagas} pagas (US$ ${(x.cents / 100).toFixed(2)}), ${x.reemb} reembolsadas`);
      return { texto: `LOJA [VERIFIED]\n${l.join('\n') || '(ainda sem vendas)'}` };
    },
  }),
  def({
    id: 'pesquisa_web',
    classe: 'pesquisa',
    descricao: 'Pesquisa na web (notícias, mercado, concorrentes, estatísticas públicas) e devolve notas com URL.',
    argumentos: '{"consulta": "o que procurar"}',
    esquema: z.object({ consulta: z.string().trim().min(3).max(300) }),
    correr: async (_ctx, a) => {
      const env = serverEnv();
      if (!env.KIMI_API_KEY) return { texto: 'PESQUISA WEB: indisponível (falta KIMI_API_KEY).' };
      const r = await pesquisarNaWeb({ chave: env.KIMI_API_KEY, modelo: env.KIMI_MODEL, baseUrl: env.KIMI_BASE_URL }, a.consulta, '');
      return r ? { texto: `PESQUISA WEB («${a.consulta}»)\n${r.texto}`, fontes: r.fontes } : { texto: 'PESQUISA WEB: sem resultados.' };
    },
  }),
  def({
    id: 'paginas_amarelas',
    classe: 'pesquisa',
    descricao: 'Empresas em Moçambique por sector nas Páginas Amarelas (prospecção).',
    argumentos: '{"termos": ["sector", "..."]}',
    esquema: z.object({ termos: z.array(z.string().trim().min(2).max(40)).min(1).max(5) }),
    correr: async (_ctx, a) => {
      const r = await pesquisarPA(a.termos);
      const l = r.empresas.slice(0, 60).map((e) => `- ${e.nome} | ${e.categoria} | ${e.url}`);
      return {
        texto: `PÁGINAS AMARELAS (${a.termos.join(', ')}): ${r.empresas.length} empresas\n${l.join('\n')}`,
        fontes: [{ titulo: 'Páginas Amarelas de Moçambique', url: 'https://www.paginasamarelas.co.mz' }],
      };
    },
  }),
  def({
    id: 'calc_meta_reversa',
    classe: 'calculo',
    descricao: 'Track A: de uma meta de receita, quantas vendas, oportunidades e leads são precisos, e se é viável.',
    argumentos:
      '{"meta": n, "base": n?, "preco": n, "fecho": 0-1, "qualificacao": 0-1, "horizonteDias": n, "cicloDias": n?, "rampaDias": n?, "capacidadeEntregaMes": n?, "capacidadeLeadsMes": n?, "capacidadeVendasMes": n?}',
    esquema: z.object({
      meta: pos,
      base: num.min(0).optional(),
      preco: pos,
      fecho: taxa,
      qualificacao: taxa,
      horizonteDias: pos,
      cicloDias: num.min(0).optional(),
      rampaDias: num.min(0).optional(),
      capacidadeEntregaMes: pos.optional(),
      capacidadeLeadsMes: pos.optional(),
      capacidadeVendasMes: pos.optional(),
    }),
    correr: async (_c, a) => calc(metaReversa(a)),
  }),
  def({
    id: 'calc_lucro_liquido',
    classe: 'calculo',
    descricao: 'Track B: receita necessária para atingir um lucro líquido.',
    argumentos: '{"lucro": n, "imposto": 0-1, "margemContribuicao": 0-1, "fixosMes": n, "meses": n, "juros": n?}',
    esquema: z.object({ lucro: pos, imposto: num.min(0).lt(1), margemContribuicao: taxa, fixosMes: num.min(0), meses: pos, juros: num.min(0).optional() }),
    correr: async (_c, a) => calc(lucroLiquido(a)),
  }),
  def({
    id: 'calc_economia_unitaria',
    classe: 'calculo',
    descricao: 'Contribuição, LTV, LTV:CAC e payback do CAC.',
    argumentos: '{"preco": n, "custoVariavel": n, "cac": n?, "churn": 0-1?, "vida": n?, "arpu": n?, "runway": n?}',
    esquema: z
      .object({
        preco: pos,
        custoVariavel: num.min(0),
        cac: pos.optional(),
        churn: taxa.optional(),
        vida: pos.optional(),
        arpu: pos.optional(),
        runway: pos.optional(),
      })
      .refine((a) => a.churn !== undefined || a.vida !== undefined, 'churn ou vida'),
    correr: async (_c, a) => calc(economiaUnitaria(a)),
  }),
  def({
    id: 'calc_ponto_equilibrio',
    classe: 'calculo',
    descricao: 'Unidades e receita para cobrir os custos fixos.',
    argumentos: '{"fixos": n, "preco": n, "custoVariavel": n}',
    esquema: z.object({ fixos: num.min(0), preco: pos, custoVariavel: num.min(0) }),
    correr: async (_c, a) => calc(pontoEquilibrio(a)),
  }),
  def({
    id: 'calc_crescimento',
    classe: 'calculo',
    descricao: 'Taxa de crescimento mensal composta para ir de uma receita mensal a outra.',
    argumentos: '{"actualMes": n, "metaMes": n, "meses": n}',
    esquema: z.object({ actualMes: pos, metaMes: pos, meses: pos }),
    correr: async (_c, a) => calc(crescimentoNecessario(a)),
  }),
  def({
    id: 'calc_cenarios',
    classe: 'calculo',
    descricao: 'Três cenários de receita (conservador, base, optimista) e sensibilidade por factor.',
    argumentos: '{"leads": n|[c,b,o], "qualificacao": 0-1|[...], "fecho": 0-1|[...], "preco": n|[...], "meses": n, "oscilacao": 0-1?}',
    esquema: z.object({
      leads: triplaOuNum,
      qualificacao: triplaOuNum,
      fecho: triplaOuNum,
      preco: triplaOuNum,
      meses: z.coerce.number().int().min(1).max(60),
      oscilacao: taxa.optional(),
    }),
    correr: async (_c, a) => calc(cenarios(a)),
  }),
];

export const ferramentaPorId = (id: string) => FERRAMENTAS.find((f) => f.id === id);
