import { z } from 'zod';
import { LIMITES, MOEDAS, propostaSchema, totais, valor, type Moeda, type Proposta } from '../modelo';
import type { Pagina } from './leitor';

/**
 * Proposta com IA (AGORAMOZ Proposal Engine).
 *
 * A equipa dá o mínimo (cliente, contacto, o que o cliente pediu e o preço);
 * o motor (app Base44) escreve o diagnóstico, a Grand Slam Offer, o plano e o
 * texto da proposta. Tudo o que pode mentir é feito ou conferido AQUI:
 *
 * 1. **Preços: só os da equipa.** O motor dá o peso de cada fase; o valor é
 *    o investimento indicado × peso, com a soma exacta. Sem investimento,
 *    a proposta sai sem preços e com aviso. As opções Essencial e Completa só
 *    têm preço se a equipa o deu.
 * 2. **Factos: só com citação.** Cada afirmação «VERIFIED» tem de citar uma
 *    frase que esteja mesmo numa página lida do website, ou nas notas da
 *    equipa. Se a frase não estiver lá, passa a «NAO_CONFIRMADO».
 * 3. **ROI: contas daqui.** O motor propõe benefícios anuais por cenário,
 *    marcados como estimativa ou pressuposto; o ROI e o payback são
 *    calculados aqui, e a carta mostra só o cenário conservador.
 * 4. **Nada de provas inventadas.** Casos de sucesso e depoimentos não entram;
 *    se o texto os mencionar, a verificação avisa.
 */

export const PAISES = ['Moçambique', 'Portugal', 'Angola', 'África do Sul', 'Reino Unido', 'EUA', 'União Europeia'] as const;
export const PROCESSOS = ['directo', 'concurso', 'banco', 'multinacional', 'governo'] as const;

const curto = z.string().trim().max(LIMITES.textoCurto);
const preco = z.number().finite().min(0).max(1e12).nullable();

export const pedidoSchema = z.strictObject({
  empresa: curto.min(2, 'Indique a empresa do cliente.'),
  website: z.string().trim().max(300),
  contacto: curto,
  cargo: curto,
  pais: z.enum(PAISES),
  moeda: z.enum(MOEDAS),
  notas: z.string().trim().min(40, 'Escreva pelo menos duas frases sobre o que o cliente precisa.').max(8_000),
  setor: curto,
  funcionarios: curto,
  prazo: curto,
  decisor: curto,
  processo: z.enum(PROCESSOS),
  /** Preço da opção recomendada (o total das fases). */
  investimento: preco,
  precoEssencial: preco,
  precoCompleta: preco,
  /** Custo interno total, para a margem (nunca impresso). */
  custoInterno: preco,
});
export type PedidoProposta = z.infer<typeof pedidoSchema>;

/* ------------------------------------------------------ resposta do motor */

export const ETIQUETAS = ['VERIFIED', 'ESTIMATE', 'ASSUMPTION', 'UNKNOWN'] as const;
const PRIORIDADES = ['alta', 'media', 'baixa'] as const;

const s = z.string();
const item = z.object({ componente: s, resolve: s });
export const respostaSchema = z.object({
  titulo: s,
  assunto: s,
  carta: s,
  decisao: s,
  diagnostico: z
    .array(z.object({ problema: s, impacto: s, oportunidade: s, prioridade: z.enum(PRIORIDADES), recomendacao: s }))
    .min(1)
    .max(8),
  custosOcultos: z.array(z.object({ titulo: s, texto: s })).max(4),
  oferta: z.object({
    nome: s,
    transformacao: s,
    sonho: s,
    probabilidade: s,
    tempo: s,
    esforco: s,
    stack: z.array(item).min(1).max(8),
    bonus: z.array(item).max(3),
    garantia: s,
    urgencia: s,
  }),
  objectivos: z.array(s).max(8),
  fases: z
    .array(
      z.object({
        nome: s,
        entregaveis: s,
        semanasMin: z.number().int().min(0).max(104),
        semanasMax: z.number().int().min(0).max(104),
        peso: z.number().min(0).max(100),
      }),
    )
    .min(1)
    .max(8),
  opcoes: z.object({ essencial: s, recomendada: s, completa: s }),
  condicoes: z.array(s).max(8),
  riscos: z.array(z.object({ risco: s, mitigacao: s })).max(8),
  passos: z.array(s).max(6),
  roi: z.array(
    z.object({
      descricao: s,
      formula: s,
      conservador: z.number().min(0).max(1e13),
      provavel: z.number().min(0).max(1e13),
      otimista: z.number().min(0).max(1e13),
      etiqueta: z.enum(['ESTIMATE', 'ASSUMPTION']),
    }),
  ).max(6),
  afirmacoes: z.array(z.object({ texto: s, etiqueta: z.enum(ETIQUETAS), fonte: s, citacao: s })).max(30),
  perguntas: z.array(s).max(8),
  score: z.object({ valor: z.number().min(0).max(100), fatores: z.array(s).max(6), melhorias: z.array(s).max(5) }),
});
export type RespostaMotor = z.infer<typeof respostaSchema>;

/** O mesmo esquema, em JSON Schema, para a IA do Base44 (`response_json_schema`). */
export const SCHEMA_PROPOSTA: object = z.toJSONSchema(respostaSchema, { target: 'draft-7' });

/* ------------------------------------------------------------------ prompt */

export function promptProposta(p: PedidoProposta, paginas: readonly Pagina[], erroAnterior?: string): string {
  const fontes = paginas.length
    ? paginas.map((pg, i) => `[P${i + 1}] ${pg.url}\nTítulo: ${pg.titulo}\n${pg.texto}`).join('\n\n---\n\n')
    : '(sem website lido)';
  const precos =
    p.investimento === null
      ? 'A equipa ainda não indicou o preço: não escrevas nenhum valor monetário da AGORAMOZ.'
      : `Investimento da opção recomendada: ${valor(p.investimento, p.moeda)} (é a equipa que fixa os preços; não escrevas outros).`;
  return `És o AGORAMOZ Proposal Engine: escreves propostas comerciais B2B premium para a AGORAMOZ (consultoria, Maputo, Moçambique), em português ${p.pais === 'Portugal' ? 'de Portugal' : 'de Moçambique'}, tom directo e sénior, frases curtas, sem jargão vazio.

Método: Grand Slam Offer (Alex Hormozi). Valor = (resultado de sonho × probabilidade de sucesso) ÷ (tempo até ao resultado × esforço e sacrifício). Aumenta os dois primeiros e reduz os dois últimos: metodologia e marcos claros; quick wins nos primeiros 14–30 dias; feito por nós, automação, formação e suporte.

REGRAS DE VERDADE (obrigatórias):
- Não inventes clientes, casos de sucesso, depoimentos, prémios, certificações, números da AGORAMOZ ou resultados passados. Não escrevas «caso de sucesso» nem «depoimento».
- ${precos}
- Em "fases", dá só o "peso" relativo de cada fase (o código calcula o valor). Não escrevas preços em nenhum texto.
- Em "afirmacoes", lista os factos sobre o cliente que usaste. "VERIFIED" só com "fonte" = o URL exacto de uma página [P…] ou "cliente" (as notas da equipa), e "citacao" = uma frase copiada letra a letra dessa fonte (12 a 200 caracteres). Se não tens citação, usa "ASSUMPTION" ou "UNKNOWN" com fonte "".
- Em "roi", benefícios anuais na moeda ${p.moeda}, com a fórmula escrita (ex.: "20 h/semana × 48 semanas × 600 MZN/h"); conservador ≤ provável ≤ optimista; "ESTIMATE" se vem de dados das fontes, "ASSUMPTION" se é pressuposto a confirmar com o cliente. Se não houver base, devolve "roi": [].
- "perguntas": o que falta saber e é crítico para fechar (no máximo 6).
- "score": probabilidade de fecho 0–100, os factores que pesam e as 3 melhorias que mais a fariam subir antes do envio.
- Títulos dizem a conclusão, não o tema. "titulo" até 90 caracteres; textos curtos até 110; textos médios até 380; "carta" (resumo executivo, 2–4 parágrafos separados por linha em branco) até 1 800.
- Processo de compra: ${p.processo}${p.processo !== 'directo' ? ' — adapta o tom e as condições a compras formais' : ''}.

CLIENTE
Empresa: ${p.empresa}
Website: ${p.website || '(não tem)'}
Contacto: ${p.contacto || '—'} ${p.cargo ? `(${p.cargo})` : ''}
País: ${p.pais}
Setor: ${p.setor || '—'} · Funcionários: ${p.funcionarios || '—'} · Prazo: ${p.prazo || '—'} · Quem decide: ${p.decisor || '—'}

NOTAS DA EQUIPA [cliente]
${p.notas}

PÁGINAS DO WEBSITE
${fontes}
${erroAnterior ? `\nA resposta anterior não cumpria o esquema (${erroAnterior}). Responde de novo, só com JSON válido.` : ''}`;
}

/* ------------------------------------------------------------- verificação */

export type Etiqueta = (typeof ETIQUETAS)[number] | 'NAO_CONFIRMADO';
export interface Afirmacao {
  readonly texto: string;
  readonly etiqueta: Etiqueta;
  readonly fonte: string;
  readonly citacao: string;
}

const norm = (x: string) =>
  x
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
const semBarra = (u: string) => u.trim().replace(/#.*$/, '').replace(/\/+$/, '').replace(/^https?:\/\/(www\.)?/i, '');

/** Uma afirmação «VERIFIED» só fica assim se a citação estiver mesmo na fonte. */
export function verificarCitacoes(
  afirmacoes: RespostaMotor['afirmacoes'],
  paginas: readonly Pagina[],
  notas: string,
): Afirmacao[] {
  return afirmacoes.map((a) => {
    const base = { texto: a.texto.trim(), fonte: a.fonte.trim(), citacao: a.citacao.trim() };
    if (a.etiqueta !== 'VERIFIED') return { ...base, etiqueta: a.etiqueta };
    const c = norm(a.citacao);
    let texto: string | undefined;
    if (norm(a.fonte) === 'cliente') texto = notas;
    else texto = paginas.find((p) => semBarra(p.url) === semBarra(a.fonte))?.texto;
    const ok = c.length >= 12 && texto !== undefined && norm(texto).includes(c);
    return { ...base, etiqueta: ok ? 'VERIFIED' : 'NAO_CONFIRMADO' };
  });
}

/* ------------------------------------------------------------------ contas */

/** Reparte um total por pesos, em unidades inteiras, com a soma exacta. */
export function repartir(total: number, pesos: readonly number[]): number[] {
  const soma = pesos.reduce((a, b) => a + b, 0);
  if (!pesos.length) return [];
  const w = soma > 0 ? pesos : pesos.map(() => 1);
  const sw = soma > 0 ? soma : pesos.length;
  const partes = w.map((x) => Math.floor((total * x) / sw));
  partes[partes.length - 1]! += Math.round(total) - partes.reduce((a, b) => a + b, 0);
  return partes;
}

export const CENARIOS = ['conservador', 'provavel', 'otimista'] as const;
export type Cenario = (typeof CENARIOS)[number];
export interface ResultadoRoi {
  readonly cenario: Cenario;
  readonly retornoAnual: number;
  /** (retorno anual − investimento) / investimento. */
  readonly roi: number | null;
  readonly paybackMeses: number | null;
}

export function calcularRoi(beneficios: RespostaMotor['roi'], investimento: number): ResultadoRoi[] {
  return CENARIOS.map((cenario) => {
    const retornoAnual = beneficios.reduce((a, b) => a + b[cenario], 0);
    return {
      cenario,
      retornoAnual,
      roi: investimento > 0 ? (retornoAnual - investimento) / investimento : null,
      paybackMeses: investimento > 0 && retornoAnual > 0 ? Math.round(((investimento * 12) / retornoAnual) * 10) / 10 : null,
    };
  });
}

/* ---------------------------------------------------------------- montagem */

export interface Dossier {
  readonly diagnostico: RespostaMotor['diagnostico'];
  readonly custosOcultos: RespostaMotor['custosOcultos'];
  readonly oferta: RespostaMotor['oferta'];
  readonly roi: { readonly beneficios: RespostaMotor['roi']; readonly cenarios: readonly ResultadoRoi[] };
  readonly afirmacoes: readonly Afirmacao[];
  readonly perguntas: readonly string[];
  readonly score: RespostaMotor['score'];
  readonly paginas: readonly { url: string; titulo: string }[];
  readonly falhasLeitura: readonly string[];
  /** O que a equipa tem de resolver antes de enviar. */
  readonly avisos: readonly string[];
}

const PROIBIDO = /casos? de sucesso|depoimentos?|testemunhos?|testimonials?|case stud(y|ies)/i;
const corta = (x: string, n: number) => {
  const t = x.replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…`;
};
const cortaCarta = (x: string) => {
  const t = x.trim();
  return t.length <= LIMITES.carta ? t : `${t.slice(0, LIMITES.carta - 1).replace(/\s+\S*$/, '')}…`;
};
const C = LIMITES.textoCurto;
const M = LIMITES.textoMedio;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const meses = (x: number) => `${String(x).replace('.', ',')} ${x === 1 ? 'mês' : 'meses'}`;

export function montar(
  r: RespostaMotor,
  p: PedidoProposta,
  paginas: readonly Pagina[],
  falhasLeitura: readonly string[],
  hoje: string,
): { proposta: Proposta; dossier: Dossier } {
  const moeda: Moeda = p.moeda;
  const inv = p.investimento ?? 0;
  const pesos = r.fases.map((f) => f.peso);
  const valores = repartir(inv, pesos);
  const custos = p.custoInterno === null ? null : repartir(p.custoInterno, pesos);
  const fases: Proposta['fases'] = r.fases.slice(0, LIMITES.fases).map((f, i) => ({
    nome: corta(f.nome, C),
    entregaveis: corta(f.entregaveis, M),
    semanasMin: Math.min(f.semanasMin, f.semanasMax),
    semanasMax: Math.max(f.semanasMin, f.semanasMax),
    valor: valores[i] ?? 0,
    custo: custos ? (custos[i] ?? 0) : null,
  }));

  const cenarios = calcularRoi(r.roi, inv);
  const cons = cenarios[0]!;
  const paragrafos = [cortaCarta(r.carta)];
  if (inv > 0 && cons.retornoAnual > 0 && cons.roi !== null) {
    paragrafos.push(
      `No cenário conservador, estimamos um retorno de ${valor(cons.retornoAnual, moeda)} por ano para um investimento de ${valor(inv, moeda)}: ROI de ${pct(cons.roi)}${cons.paybackMeses !== null ? ` e recuperação do investimento em ${meses(cons.paybackMeses)}` : ''}. É uma estimativa: os pressupostos estão no anexo e confirmamo-los consigo.`,
    );
  }
  const carta = cortaCarta(paragrafos.join('\n\n'));

  const opcoes: Proposta['opcoes'] = [];
  if (p.investimento !== null) {
    if (p.precoEssencial !== null) opcoes.push({ nome: 'Essencial', descricao: corta(r.opcoes.essencial, M), valor: p.precoEssencial, recomendada: false });
    opcoes.push({ nome: 'Recomendada', descricao: corta(r.opcoes.recomendada, M), valor: totais({ fases }).total, recomendada: true });
    if (p.precoCompleta !== null) opcoes.push({ nome: 'Completa', descricao: corta(r.opcoes.completa, M), valor: p.precoCompleta, recomendada: false });
  }

  const solucao: Proposta['solucao'] = [
    { titulo: corta(r.oferta.nome, C), texto: corta(r.oferta.transformacao, M) },
    ...r.oferta.stack.map((x) => ({ titulo: corta(x.componente, C), texto: corta(x.resolve, M) })),
    ...r.oferta.bonus.map((x) => ({ titulo: corta(`Bónus: ${x.componente}`, C), texto: corta(x.resolve, M) })),
  ].slice(0, LIMITES.solucao - (r.oferta.garantia.trim() ? 1 : 0));
  if (r.oferta.garantia.trim()) solucao.push({ titulo: 'Garantia', texto: corta(r.oferta.garantia, M) });

  const prioridade = { alta: 0, media: 1, baixa: 2 } as const;
  const contexto = [...r.diagnostico]
    .sort((a, b) => prioridade[a.prioridade] - prioridade[b.prioridade])
    .map((d) => ({ titulo: corta(d.problema, C), texto: corta(`${d.impacto} ${d.oportunidade}`, M) }))
    .slice(0, LIMITES.contexto);

  const proposta = propostaSchema.parse({
    versao: 1,
    projeto: corta(r.oferta.nome, C),
    titulo: corta(r.titulo, C),
    cliente: corta(p.empresa, C),
    destinatario: corta([p.contacto, p.cargo].filter(Boolean).join(', '), C),
    preparadaPor: 'AGORAMOZ',
    data: hoje,
    validadeDias: 30,
    moeda,
    assunto: corta(r.assunto, C),
    carta,
    decisao: corta(r.decisao, M),
    contexto,
    objectivos: r.objectivos.map((o) => corta(o, M)).filter(Boolean).slice(0, LIMITES.objectivos),
    solucao,
    fases,
    opcoes,
    condicoes: r.condicoes.map((c) => corta(c, M)).filter(Boolean).slice(0, LIMITES.condicoes),
    riscos: r.riscos.slice(0, LIMITES.riscos).map((x) => ({ risco: corta(x.risco, C), mitigacao: corta(x.mitigacao, M) })),
    passos: r.passos.map((x) => corta(x, M)).filter(Boolean).slice(0, LIMITES.passos),
  } satisfies Proposta);

  const afirmacoes = verificarCitacoes(r.afirmacoes, paginas, p.notas);
  const avisos: string[] = [];
  if (p.investimento === null) avisos.push('Sem investimento indicado: a proposta não tem preços. Indique-o e gere de novo, ou preencha os valores das fases no editor.');
  const rebaixadas = afirmacoes.filter((a) => a.etiqueta === 'NAO_CONFIRMADO').length;
  if (rebaixadas) avisos.push(`${rebaixadas} afirmação(ões) que a IA deu como verificadas não têm a citação na fonte: confirme-as ou retire-as do texto.`);
  if (afirmacoes.some((a) => a.etiqueta === 'UNKNOWN')) avisos.push('Há factos por saber (UNKNOWN): veja as perguntas ao cliente.');
  const textos: string[] = [];
  JSON.stringify(proposta, (_k, v: unknown) => {
    if (typeof v === 'string') textos.push(v);
    return v;
  });
  const tudo = textos.join('\n');
  if (PROIBIDO.test(tudo)) avisos.push('O texto menciona casos de sucesso ou depoimentos: confirme que são reais e autorizados, ou retire-os.');
  if (/\[[^\]]*\]/.test(tudo)) avisos.push('O texto tem marcadores entre parênteses rectos por preencher.');
  if (r.roi.some((b) => b.etiqueta === 'ASSUMPTION')) avisos.push('O ROI assenta em pressupostos a confirmar com o cliente.');
  if (!paginas.length && p.website.trim()) avisos.push('Não foi possível ler o website: o diagnóstico vem só das notas da equipa.');

  return {
    proposta,
    dossier: {
      diagnostico: r.diagnostico,
      custosOcultos: r.custosOcultos,
      oferta: r.oferta,
      roi: { beneficios: r.roi, cenarios },
      afirmacoes,
      perguntas: r.perguntas,
      score: r.score,
      paginas: paginas.map((x) => ({ url: x.url, titulo: x.titulo })),
      falhasLeitura,
      avisos,
    },
  };
}
