import { describe, expect, it, vi } from 'vitest';
import { calcularRoi, montar, pedidoSchema, repartir, respostaSchema, SCHEMA_PROPOSTA, verificarCitacoes, type RespostaMotor } from './gerar';
import { ligacoesInternas, lerWebsite, normalizarWebsite, textoDoHtml } from './leitor';
import { criarMotorNvidia, gerarPropostaIA } from './motor';
import { ErroMotor } from '@/lib/cursos/motor';
import { totais, verificar } from '../modelo';

vi.mock('@/lib/config/env', () => ({ serverEnv: () => ({ PROPOSTAS_ENGINE: 'off' }) }));
vi.mock('@/lib/log/logger', () => ({ log: { info: () => {}, warn: () => {}, error: () => {} } }));

const NOTAS = 'O cliente perde 30% das encomendas por falta de seguimento comercial e quer vender mais em Maputo.';
const pedido = {
  empresa: 'Exemplo Lda',
  website: 'exemplo.co.mz',
  contacto: 'Ana',
  cargo: 'CEO',
  pais: 'Moçambique',
  moeda: 'MZN',
  notas: NOTAS,
  setor: '',
  funcionarios: '',
  prazo: '',
  decisor: '',
  processo: 'directo',
  investimento: 1_000_000,
  precoEssencial: null,
  precoCompleta: 1_500_000,
  custoInterno: 600_000,
} as const;

const PAGINA = { url: 'https://exemplo.co.mz/sobre', titulo: 'Sobre', texto: 'A Exemplo distribui bebidas em Maputo desde 2010.' };

function resposta(extra: Partial<RespostaMotor> = {}): RespostaMotor {
  return {
    titulo: 'As vendas param no seguimento',
    assunto: 'Programa de vendas',
    carta: 'Caro cliente,\n\nPropomos um programa.',
    decisao: 'Aprovar a fase 1.',
    diagnostico: [
      { problema: 'Seguimento fraco', impacto: 'Perde encomendas.', oportunidade: 'Recuperar receita.', prioridade: 'baixa', recomendacao: 'CRM.' },
      { problema: 'Sem funil', impacto: 'Sem previsão.', oportunidade: 'Previsibilidade.', prioridade: 'alta', recomendacao: 'Funil.' },
    ],
    custosOcultos: [],
    oferta: {
      nome: 'Fecho em 30 Dias',
      transformacao: 'De leads perdidos a vendas fechadas.',
      sonho: 'Mais receita',
      probabilidade: 'Método',
      tempo: 'Quick wins',
      esforco: 'Feito por nós',
      stack: [{ componente: 'CRM', resolve: 'Seguimento.' }],
      bonus: [{ componente: 'Guiões', resolve: 'Menos esforço.' }],
      garantia: 'Se não atingirmos X, continuamos sem custo.',
      urgencia: '',
    },
    objectivos: ['Subir a conversão'],
    fases: [
      { nome: 'Diagnóstico', entregaveis: 'Mapa', semanasMin: 2, semanasMax: 3, peso: 1 },
      { nome: 'Implementação', entregaveis: 'CRM', semanasMin: 4, semanasMax: 6, peso: 2 },
    ],
    opcoes: { essencial: 'Só diagnóstico', recomendada: 'Tudo', completa: 'Tudo e operação' },
    condicoes: ['50% na adjudicação'],
    riscos: [{ risco: 'Adopção', mitigacao: 'Formação' }],
    passos: ['Aprovar'],
    roi: [{ descricao: 'Encomendas recuperadas', formula: '10 × 50 000 × 12', conservador: 2_000_000, provavel: 3_000_000, otimista: 4_000_000, etiqueta: 'ASSUMPTION' }],
    afirmacoes: [
      { texto: 'Distribui bebidas', etiqueta: 'VERIFIED', fonte: 'https://exemplo.co.mz/sobre/', citacao: 'distribui bebidas em Maputo' },
      { texto: 'Tem 500 clientes', etiqueta: 'VERIFIED', fonte: 'https://exemplo.co.mz/sobre', citacao: 'tem 500 clientes activos' },
      { texto: 'Perde encomendas', etiqueta: 'VERIFIED', fonte: 'cliente', citacao: 'perde 30% das encomendas' },
    ],
    perguntas: ['Qual o ticket médio?'],
    score: { valor: 62, fatores: ['Dor clara'], melhorias: ['Confirmar decisor'] },
    ...extra,
  };
}

describe('contas', () => {
  it('reparte com a soma exacta', () => {
    expect(repartir(1_000_000, [1, 2])).toEqual([333_333, 666_667]);
    expect(repartir(100, [0, 0, 0]).reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('ROI e payback', () => {
    const [c] = calcularRoi(resposta().roi, 1_000_000);
    expect(c).toEqual({ cenario: 'conservador', retornoAnual: 2_000_000, roi: 1, paybackMeses: 6 });
    expect(calcularRoi(resposta().roi, 0)[0]!.roi).toBeNull();
  });
});

describe('citações', () => {
  it('só fica verificado o que está mesmo na fonte', () => {
    const a = verificarCitacoes(resposta().afirmacoes, [PAGINA], NOTAS);
    expect(a.map((x) => x.etiqueta)).toEqual(['VERIFIED', 'NAO_CONFIRMADO', 'VERIFIED']);
  });
});

describe('montar', () => {
  it('preços só da equipa, margem, opções e ROI na carta', () => {
    const { proposta, dossier } = montar(resposta(), pedidoSchema.parse(pedido), [PAGINA], [], '2026-12-06');
    expect(totais(proposta).total).toBe(1_000_000);
    expect(totais(proposta).custo).toBe(600_000);
    expect(proposta.opcoes.map((o) => [o.nome, o.valor, o.recomendada])).toEqual([
      ['Recomendada', 1_000_000, true],
      ['Completa', 1_500_000, false],
    ]);
    expect(proposta.contexto[0]!.titulo).toBe('Sem funil');
    expect(proposta.solucao.at(-1)!.titulo).toBe('Garantia');
    expect(proposta.carta).toMatch(/ROI de 100%/);
    expect(verificar(proposta).filter((x) => x.nivel === 'bloqueia')).toEqual([]);
    expect(dossier.avisos.join(' ')).toMatch(/citação/);
    expect(dossier.avisos.join(' ')).not.toMatch(/parênteses/);
  });
  it('sem investimento: sem preços nem opções, e aviso', () => {
    const { proposta, dossier } = montar(resposta(), pedidoSchema.parse({ ...pedido, investimento: null }), [], [], '2026-12-06');
    expect(totais(proposta).total).toBe(0);
    expect(proposta.opcoes).toEqual([]);
    expect(proposta.carta).not.toMatch(/ROI/);
    expect(dossier.avisos[0]).toMatch(/Sem investimento/);
  });
  it('avisa de marcadores por preencher', () => {
    const r = resposta({ passos: ['Reunião com [nome do director]'] });
    expect(montar(r, pedidoSchema.parse(pedido), [], [], '2026-12-06').dossier.avisos.join(' ')).toMatch(/parênteses/);
  });
  it('avisa de depoimentos', () => {
    const r = resposta({ passos: ['Ver os depoimentos dos clientes'] });
    expect(montar(r, pedidoSchema.parse(pedido), [], [], '2026-12-06').dossier.avisos.join(' ')).toMatch(/depoimentos/);
  });
  it('corta textos longos aos limites do modelo', () => {
    const r = resposta({ titulo: 'x '.repeat(200), carta: 'y '.repeat(2000) });
    const { proposta } = montar(r, pedidoSchema.parse(pedido), [], [], '2026-12-06');
    expect(proposta.titulo.length).toBeLessThanOrEqual(120);
    expect(proposta.carta.length).toBeLessThanOrEqual(2400);
  });
});

describe('esquema', () => {
  it('JSON Schema gerado para o Base44', () => {
    expect(SCHEMA_PROPOSTA).toMatchObject({ type: 'object' });
    expect(respostaSchema.safeParse(resposta()).success).toBe(true);
  });
});

describe('leitor', () => {
  it('normaliza e recusa endereços não públicos', () => {
    expect(normalizarWebsite('exemplo.co.mz')?.href).toBe('https://exemplo.co.mz/');
    expect(normalizarWebsite('http://exemplo.co.mz')?.protocol).toBe('https:');
    expect(normalizarWebsite('localhost')).toBeNull();
    expect(normalizarWebsite('https://10.0.0.1')).toBeNull();
  });
  it('tira scripts e escolhe páginas internas', () => {
    const html = '<title>X &amp; Y</title><script>mal()</script><p>Olá&nbsp;mundo</p><a href="/sobre">S</a><a href="https://outro.com/sobre">O</a><a href="/blog/x">B</a><a href="/servicos">V</a>';
    expect(textoDoHtml(html)).toEqual({ titulo: 'X & Y', texto: 'Olá mundo\nS O B V' });
    expect(ligacoesInternas(html, new URL('https://exemplo.co.mz/')).map((u) => u.pathname)).toEqual(['/sobre', '/servicos']);
  });
  it('lê a página inicial e as internas; recusa redireccionar para fora', async () => {
    const f = vi.fn(async (u: string) => {
      if (u === 'https://exemplo.co.mz/') return new Response(`<p>${'texto da página inicial '.repeat(5)}</p><a href="/sobre">s</a><a href="/contactos">c</a>`, { headers: { 'content-type': 'text/html' } });
      if (u === 'https://exemplo.co.mz/sobre') return new Response(`<p>${'sobre nós '.repeat(20)}</p>`, { headers: { 'content-type': 'text/html' } });
      return new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } });
    });
    const r = await lerWebsite('exemplo.co.mz', f as unknown as typeof fetch);
    expect(r.paginas.map((p) => p.url)).toEqual(['https://exemplo.co.mz/', 'https://exemplo.co.mz/sobre']);
    expect(r.falhas.join(' ')).toMatch(/não público/);
  });
});

describe('gerarPropostaIA', () => {
  it('repete uma vez quando o JSON não serve', async () => {
    const motor = vi.fn().mockResolvedValueOnce({ titulo: 1 }).mockResolvedValueOnce(resposta());
    const r = await gerarPropostaIA({ ...pedido, website: '' }, { motor, hoje: '2026-12-06' });
    expect(r.ok).toBe(true);
    expect(motor).toHaveBeenCalledTimes(2);
    expect(motor.mock.calls[1]![0].prompt).toMatch(/não cumpria o esquema/);
  });
  it('recusa pedido sem notas', async () => {
    const r = await gerarPropostaIA({ ...pedido, notas: 'curto' }, { motor: vi.fn(), hoje: '2026-12-06' });
    expect(r).toMatchObject({ ok: false });
  });
});

describe('motor NVIDIA', () => {
  const base = { chave: 'nvapi-teste-com-mais-de-vinte', modelo: 'nvidia/nemotron-3.5-super-vl-120b-a12b', baseUrl: 'https://integrate.api.nvidia.com/v1' };
  it('pede no formato da OpenAI e tira o raciocínio antes do JSON', async () => {
    const f = vi.fn(async () =>
      Response.json({ choices: [{ message: { content: '<think>a pensar {x}</think>\nAqui está:\n```json\n{"titulo":"ok"}\n```' } }] }),
    );
    const m = criarMotorNvidia({ ...base, fetch: f as unknown as typeof fetch });
    expect(await m({ tarefa: 'proposta_ia', prompt: 'p', schema: { type: 'object' } })).toEqual({ titulo: 'ok' });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://integrate.api.nvidia.com/v1/chat/completions');
    expect((init.headers as Record<string, string>).authorization).toBe(`Bearer ${base.chave}`);
    const corpo = JSON.parse(init.body as string);
    expect(corpo.model).toBe(base.modelo);
    expect(Object.keys(corpo).sort()).toEqual(['max_tokens', 'messages', 'model', 'stream', 'temperature']);
  });
  it('tenta de novo quando a fila da NVIDIA está cheia (503)', async () => {
    let n = 0;
    const f = (async () => (++n < 3 ? new Response('{}', { status: 503 }) : Response.json({ choices: [{ message: { content: '{"a":1}' } }] }))) as unknown as typeof fetch;
    const m = criarMotorNvidia({ ...base, fetch: f, dormir: async () => {} });
    expect(await m({ tarefa: 'x', prompt: 'p', schema: {} })).toEqual({ a: 1 });
    expect(n).toBe(3);
  });
  it('códigos de erro sem o corpo da resposta', async () => {
    for (const [status, codigo] of [[401, 'recusado'], [429, 'limite'], [402, 'sem_saldo'], [500, 'indisponivel']] as const) {
      const m = criarMotorNvidia({ ...base, dormir: async () => {}, fetch: (async () => new Response('segredo', { status })) as unknown as typeof fetch });
      await expect(m({ tarefa: 'x', prompt: 'p', schema: {} })).rejects.toMatchObject({ codigo });
    }
    const m = criarMotorNvidia({ ...base, fetch: (async () => Response.json({ choices: [{ message: { content: 'sem json' } }] })) as unknown as typeof fetch });
    await expect(m({ tarefa: 'x', prompt: 'p', schema: {} })).rejects.toBeInstanceOf(ErroMotor);
  });
});
