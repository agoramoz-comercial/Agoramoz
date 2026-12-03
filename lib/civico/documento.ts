import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import { PDFArray, PDFDocument, PDFName, PDFString, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from 'pdf-lib';
import { z } from 'zod';
import { CIVICO } from '@/content/civico';
import { limpador, quebrar } from '@/lib/news/revista';
import { anonimizar } from './anonimo';
import { conferir, type ArtigoOficial } from './conferir';
import { MAX_ARTIGOS, artigoDoCorpus, citacaoNoCorpus } from './corpus';
import { PERGUNTA_MAX, PERGUNTA_MIN, dadoPessoalEm, limparPergunta } from './limites';
import { validarResposta, type Bloco, type Fonte, type Resposta, type Trecho } from './resposta';

/**
 * O documento descarregável do Portal Cívico: a consulta em PDF (A4), no
 * desenho editorial — páginas pretas e brancas alternadas, faixas curvas
 * laranja-vermelho, títulos finos em maiúsculas e números grandes.
 *
 * O motor de PDF é o do News (`lib/news/revista.ts`): pdf-lib + fontkit, as
 * mesmas fontes OFL e o mesmo limpador e quebra de linhas.
 *
 * **Nada inventado entra aqui.** O cliente envia a pergunta, a resposta já
 * conferida e só as REFERÊNCIAS dos artigos (diploma + número). O texto de
 * lei é relido do corpus; a resposta volta a passar pelo conferidor, e uma
 * citação que não esteja, palavra por palavra, no texto oficial faz o pedido
 * ser recusado (422) — no servidor a resposta já tinha sido conferida, por
 * isso uma citação por conferir só pode ser um pedido adulterado.
 */

/* ================================================================ pedido */

const MARCA = /^\d{1,4}\/\d{4}$/;

export const pedidoDocumentoSchema = z.strictObject({
  pergunta: z
    .string()
    .max(PERGUNTA_MAX * 2)
    .transform(limparPergunta)
    .pipe(z.string().min(PERGUNTA_MIN).max(PERGUNTA_MAX)),
  resposta: z.unknown(),
  oficial: z
    .array(z.strictObject({ numero: z.string().regex(MARCA), n: z.number().int().positive().max(9999) }))
    .max(MAX_ARTIGOS)
    .default([]),
});

export interface DocumentoCivico {
  /** A pergunta, sem nomes de pessoas. */
  readonly pergunta: string;
  /** A resposta conferida AGORA, no servidor. */
  readonly resposta: Resposta;
  /** Os artigos, relidos do corpus. */
  readonly oficial: readonly ArtigoOficial[];
}

/** O que segue no link assinado: sem texto de lei (relê-se do corpus) e sem o texto corrido (recalcula-se). */
export interface PedidoDocumento {
  readonly pergunta: string;
  readonly resposta: { readonly blocos: readonly Bloco[]; readonly fontes: readonly Fonte[]; readonly texto: '' };
  readonly oficial: readonly { readonly numero: string; readonly n: number }[];
}

export type Preparacao =
  | { readonly ok: true; readonly doc: DocumentoCivico; readonly pedido: PedidoDocumento }
  | { readonly ok: false; readonly status: 400 | 422; readonly motivo: string };

export function prepararDocumento(x: unknown): Preparacao {
  const p = pedidoDocumentoSchema.safeParse(x);
  if (!p.success) return { ok: false, status: 400, motivo: 'schema' };
  if (!validarResposta(p.data.resposta)) return { ok: false, status: 400, motivo: 'resposta' };
  if (dadoPessoalEm(p.data.pergunta)) return { ok: false, status: 422, motivo: 'dado-pessoal' };
  const pergunta = anonimizar(p.data.pergunta).texto;

  const oficial: ArtigoOficial[] = [];
  for (const ref of p.data.oficial) {
    const a = artigoDoCorpus(ref.numero, ref.n);
    if (!a) return { ok: false, status: 422, motivo: 'artigo-fora-do-corpus' };
    if (!oficial.some((o) => o.numero === a.numero && o.n === a.n)) oficial.push(a);
  }

  const { resposta, conferencia } = conferir(p.data.resposta, {
    artigos: new Set(oficial.map((a) => a.n)),
    citacaoConferida: citacaoNoCorpus,
    pergunta,
    ...(oficial.length ? { textoOficial: oficial.map((a) => `${a.epigrafe} ${a.paragrafos.join(' ')}`).join('  ') } : {}),
  });
  if (conferencia.citacoes > 0) return { ok: false, status: 422, motivo: 'citacao-por-conferir' };
  if (resposta.blocos.length === 0) return { ok: false, status: 422, motivo: 'resposta-vazia' };

  return {
    ok: true,
    doc: { pergunta, resposta, oficial },
    pedido: {
      pergunta,
      resposta: { blocos: resposta.blocos, fontes: resposta.fontes, texto: '' },
      oficial: oficial.map((a) => ({ numero: a.numero, n: a.n })),
    },
  };
}

export function nomeDoDocumento(data: Date): string {
  return `agoramoz-civico-${data.toISOString().slice(0, 10)}.pdf`;
}

/* ================================================================== PDF */

const A4 = { w: 595.28, h: 841.89 } as const;
const M = 50;
const LARG = A4.w - 2 * M;
const RODAPE = 56;

const PRETO = rgb(0.043, 0.039, 0.035);
const BRANCO = rgb(1, 1, 1);
const LARANJA = rgb(0xff / 255, 0x3b / 255, 0x10 / 255);
const CINZA = rgb(0.42, 0.4, 0.38);
const CINZA_NOITE = rgb(0.66, 0.64, 0.6);
const FIO_DIA = rgb(0.82, 0.8, 0.77);
const FIO_NOITE = rgb(0.28, 0.27, 0.26);

interface Fontes {
  fina: PDFFont;
  display: PDFFont;
  sans: PDFFont;
  forte: PDFFont;
}

const lerFonte = (nome: string) => readFileSync(join(process.cwd(), 'lib', 'email', 'fontes', nome));

async function carregarFontes(pdf: PDFDocument): Promise<Fontes> {
  try {
    pdf.registerFontkit(fontkit);
    const [fina, display, sans, forte] = await Promise.all([
      pdf.embedFont(lerFonte('InterDisplay-Light.ttf'), { subset: true }),
      pdf.embedFont(lerFonte('InterDisplay-SemiBold.ttf'), { subset: true }),
      pdf.embedFont(lerFonte('Inter-Regular.ttf'), { subset: true }),
      pdf.embedFont(lerFonte('Inter-SemiBold.ttf'), { subset: true }),
    ]);
    return { fina, display, sans, forte };
  } catch {
    const [sans, forte] = await Promise.all([pdf.embedFont(StandardFonts.Helvetica), pdf.embedFont(StandardFonts.HelveticaBold)]);
    return { fina: sans, display: forte, sans, forte };
  }
}

async function carregarMarca(pdf: PDFDocument): Promise<PDFImage | null> {
  try {
    return await pdf.embedPng(readFileSync(join(process.cwd(), 'public', 'marca', 'agoramoz-civico.png')));
  } catch {
    return null;
  }
}

type Fundo = 'preto' | 'branco';

interface Estilo {
  readonly f: PDFFont;
  readonly tam: number;
  readonly entrelinha?: number;
  readonly cor?: RGB;
}

/** Os blocos da resposta, já sem marcação: texto corrido, pontos numerados, subtítulos e citações. */
type Peca =
  | { readonly tipo: 'texto'; readonly v: string }
  | { readonly tipo: 'ponto'; readonly v: string }
  | { readonly tipo: 'subtitulo'; readonly v: string }
  | { readonly tipo: 'citacao'; readonly v: string };

const textoDe = (t: readonly Trecho[]) => t.map((x) => (x.t === 'ligacao' ? `${x.v} [${x.n}]` : x.v)).join('').trim();

/** Um subtítulo que abre «o que fazer a seguir» manda o que vem depois para a página dos próximos passos. */
const PASSOS = /pr[oó]xim|passos?\b|onde (ir|se dirigir|recorrer)|o que (pode|deve) fazer|como (proceder|agir|fazer)|a quem|recorrer|reclamar|procurar ajuda/i;

export function repartir(blocos: readonly Bloco[]): { simples: Peca[]; passos: Peca[] } {
  const simples: Peca[] = [];
  const passos: Peca[] = [];
  let alvo = simples;
  for (const b of blocos) {
    switch (b.tipo) {
      case 'titulo':
        alvo = PASSOS.test(b.texto) ? passos : simples;
        alvo.push({ tipo: 'subtitulo', v: b.texto });
        break;
      case 'paragrafo':
        alvo.push({ tipo: 'texto', v: textoDe(b.trechos) });
        break;
      case 'citacao':
        alvo.push({ tipo: 'citacao', v: textoDe(b.trechos) });
        break;
      case 'lista':
        for (const item of b.itens) alvo.push({ tipo: 'ponto', v: textoDe(item) });
        break;
      case 'tabela':
        alvo.push({ tipo: 'texto', v: b.cabecalho.join(' · ') });
        for (const l of b.linhas) alvo.push({ tipo: 'ponto', v: l.join(' · ') });
        break;
    }
  }
  return { simples: simples.filter((p) => p.v), passos: passos.filter((p) => p.v) };
}

function dataPt(d: Date): string {
  return new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Maputo' }).format(d);
}

class Livro {
  page!: PDFPage;
  fundo: Fundo = 'preto';
  y = 0;
  private numero = 0;
  readonly limpar: Map<PDFFont, (s: string) => string> = new Map();

  constructor(
    readonly pdf: PDFDocument,
    readonly F: Fontes,
    readonly marca: PDFImage | null,
    readonly data: Date,
  ) {}

  l(f: PDFFont, s: string): string {
    let fn = this.limpar.get(f);
    if (!fn) this.limpar.set(f, (fn = limpador(f)));
    return fn(s);
  }

  get tinta(): RGB {
    return this.fundo === 'preto' ? BRANCO : PRETO;
  }
  get apagado(): RGB {
    return this.fundo === 'preto' ? CINZA_NOITE : CINZA;
  }
  get fio(): RGB {
    return this.fundo === 'preto' ? FIO_NOITE : FIO_DIA;
  }

  nova(fundo: Fundo): void {
    this.page = this.pdf.addPage([A4.w, A4.h]);
    this.fundo = fundo;
    this.numero += 1;
    this.page.drawRectangle({ x: 0, y: 0, width: A4.w, height: A4.h, color: fundo === 'preto' ? PRETO : BRANCO });
    this.y = A4.h - M;
    this.rodape();
  }

  private rodape(): void {
    const t = this.l(this.F.forte, `${CIVICO.documento.marca}  ·  ${dataPt(this.data)}`);
    this.page.drawText(t, { x: M, y: 30, size: 7, font: this.F.forte, color: this.apagado });
    const n = this.l(this.F.sans, `${CIVICO.documento.pagina} ${String(this.numero).padStart(2, '0')}`);
    this.page.drawText(n, { x: A4.w - M - this.F.sans.widthOfTextAtSize(n, 7), y: 30, size: 7, font: this.F.sans, color: this.apagado });
  }

  /** Linhas de um texto numa largura. */
  linhas(texto: string, e: Estilo, largura: number): string[] {
    return quebrar(this.l(e.f, texto), e.f, e.tam, largura);
  }

  altura(texto: string, e: Estilo, largura: number): number {
    return this.linhas(texto, e, largura).length * (e.entrelinha ?? e.tam * 1.4);
  }

  /** Escreve a partir de `y` (topo da primeira linha) e devolve o `y` por baixo. */
  escrever(texto: string, e: Estilo, x: number, y: number, largura: number, maxLinhas = Infinity): number {
    const ent = e.entrelinha ?? e.tam * 1.4;
    let ls = this.linhas(texto, e, largura);
    if (ls.length > maxLinhas) {
      ls = ls.slice(0, maxLinhas);
      ls[ls.length - 1] = `${ls[ls.length - 1]!.replace(/\s*\S+$/, '')}…`;
    }
    for (const linha of ls) {
      this.page.drawText(linha, { x, y: y - e.tam, size: e.tam, font: e.f, color: e.cor ?? this.tinta });
      y -= ent;
    }
    return y;
  }

  fioH(y: number, x = M, w = LARG): void {
    this.page.drawLine({ start: { x, y }, end: { x: x + w, y }, thickness: 0.5, color: this.fio });
  }

  /** Rótulo da secção (número pequeno + título fino grande). */
  cabecalho(numero: string, titulo: string, nota?: string): void {
    this.page.drawText(numero, { x: M, y: this.y - 9, size: 9, font: this.F.forte, color: LARANJA });
    this.y -= 26;
    this.y = this.escrever(titulo, { f: this.F.fina, tam: 38, entrelinha: 40 }, M, this.y, LARG - 70);
    this.y -= 8;
    if (nota) this.y = this.escrever(nota, { f: this.F.sans, tam: 8.6, cor: this.apagado }, M, this.y, LARG - 120);
    this.y -= 14;
    this.fioH(this.y);
    this.y -= 22;
  }

  /** Há espaço para mais `h` pontos? Senão, página nova do mesmo fundo, com o título em pequeno. */
  garantir(h: number, titulo: string): void {
    if (this.y - h >= RODAPE + 10) return;
    const fundo = this.fundo;
    this.nova(fundo);
    this.canto();
    this.page.drawText(this.l(this.F.forte, titulo), { x: M, y: this.y - 8, size: 8, font: this.F.forte, color: LARANJA });
    this.y -= 22;
    this.fioH(this.y);
    this.y -= 20;
  }

  /** O canto curvo laranja (canto superior direito nas páginas brancas, inferior esquerdo nas pretas). */
  canto(): void {
    if (this.fundo === 'branco') {
      this.page.drawSvgPath(`M ${A4.w} 0 L ${A4.w} 96 A 96 96 0 0 1 ${A4.w - 96} 0 Z`, { x: 0, y: A4.h, color: LARANJA });
    } else {
      this.page.drawSvgPath(`M 0 ${A4.h} L 0 ${A4.h - 72} A 72 72 0 0 1 72 ${A4.h} Z`, { x: 0, y: A4.h, color: LARANJA });
    }
  }

  ligacao(url: string, x: number, y: number, w: number, h: number): void {
    const anotacao = this.pdf.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: [x, y, x + w, y + h],
      Border: [0, 0, 0],
      A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) },
    });
    const ref = this.pdf.context.register(anotacao);
    const existentes = this.page.node.lookup(PDFName.of('Annots'));
    if (existentes instanceof PDFArray) existentes.push(ref);
    else this.page.node.set(PDFName.of('Annots'), this.pdf.context.obj([ref]));
  }

  logo(x: number, yTopo: number, largura: number): number {
    if (!this.marca) return 0;
    const h = (this.marca.height / this.marca.width) * largura;
    this.page.drawImage(this.marca, { x, y: yTopo - h, width: largura, height: h });
    return h;
  }
}

const D = CIVICO.documento;

function leiDaCapa(doc: DocumentoCivico): string {
  const diplomas = [...new Set(doc.oficial.map((a) => `${a.titulo} (${a.diploma})`))];
  return diplomas.length ? diplomas.join(' · ') : D.semLei;
}

/* ------------------------------------------------------------------ capa */

function capa(L: Livro, doc: DocumentoCivico): void {
  L.nova('preto');
  const F = L.F;
  L.logo(M - 6, A4.h - M + 6, 118);
  const marca = L.l(F.forte, D.marca);
  L.page.drawText(marca, { x: A4.w - M - F.forte.widthOfTextAtSize(marca, 8), y: A4.h - M - 8, size: 8, font: F.forte, color: BRANCO });

  let y = A4.h - 190;
  L.page.drawText(L.l(F.forte, D.capaEyebrow), { x: M, y: y - 9, size: 9, font: F.forte, color: LARANJA });
  y -= 22;
  y = L.escrever(D.capaRotulo, { f: F.fina, tam: 52, entrelinha: 54 }, M, y, LARG);
  y -= 18;
  L.fioH(y);
  y -= 28;

  L.page.drawText(L.l(F.forte, D.capaPergunta.toUpperCase()), { x: M, y: y - 8, size: 8, font: F.forte, color: CINZA_NOITE });
  y -= 22;
  // A pergunta em título: encolhe até caber em sete linhas.
  let tam = 30;
  while (tam > 18 && L.linhas(doc.pergunta, { f: F.fina, tam }, LARG).length > 7) tam -= 2;
  y = L.escrever(doc.pergunta, { f: F.fina, tam, entrelinha: tam * 1.18 }, M, y, LARG, 8);

  // Data e lei, por cima da faixa.
  const base = 262;
  L.fioH(base + 52);
  const col = LARG / 3;
  L.page.drawText(L.l(F.forte, D.capaData.toUpperCase()), { x: M, y: base + 30, size: 7.5, font: F.forte, color: CINZA_NOITE });
  L.escrever(dataPt(L.data), { f: F.sans, tam: 10 }, M, base + 22, col - 10);
  L.page.drawText(L.l(F.forte, D.capaLei.toUpperCase()), { x: M + col, y: base + 30, size: 7.5, font: F.forte, color: CINZA_NOITE });
  L.escrever(leiDaCapa(doc), { f: F.sans, tam: 10 }, M + col, base + 22, LARG - col, 4);

  // A faixa curva.
  L.page.drawSvgPath(
    `M 0 ${A4.h - 190} C 170 ${A4.h - 250} 330 ${A4.h - 120} ${A4.w} ${A4.h - 205} L ${A4.w} ${A4.h} L 0 ${A4.h} Z`,
    { x: 0, y: A4.h, color: LARANJA },
  );
  L.page.drawText('agoramoz.com/civico', { x: M, y: 70, size: 11, font: F.forte, color: PRETO });
  const n = String(doc.oficial.length || doc.resposta.fontes.length).padStart(2, '0');
  const rot = doc.oficial.length ? 'artigos de lei' : 'fontes';
  L.page.drawText(n, { x: A4.w - M - F.fina.widthOfTextAtSize(n, 96), y: 54, size: 96, font: F.fina, color: PRETO });
  L.page.drawText(rot.toUpperCase(), { x: A4.w - M - F.forte.widthOfTextAtSize(rot.toUpperCase(), 7.5), y: 42, size: 7.5, font: F.forte, color: PRETO });
}

/* ------------------------------------------------------------- a lei */

function paginaLei(L: Livro, doc: DocumentoCivico): void {
  L.nova('branco');
  L.canto();
  L.cabecalho('02', D.leiTitulo, D.leiNota);
  const F = L.F;
  const colNum = 150;
  const xT = M + colNum;
  const lT = LARG - colNum;
  const corpo: Estilo = { f: F.sans, tam: 8.8, entrelinha: 12.8 };

  if (doc.oficial.length === 0) {
    L.y = L.escrever(D.leiVazia, { f: F.fina, tam: 20, entrelinha: 27 }, M, L.y, LARG);
    return;
  }

  doc.oficial.forEach((a, i) => {
    const titulo = `${a.titulo} · ${a.diploma}`.toUpperCase();
    L.garantir(120, D.leiTitulo);
    if (i > 0) {
      L.fioH(L.y);
      L.y -= 22;
    }
    const topo = L.y;
    const folha = L.page;
    const num = `${a.n}.º`;
    let tamNum = 64;
    while (tamNum > 30 && F.fina.widthOfTextAtSize(num, tamNum) > colNum - 14) tamNum -= 4;
    L.page.drawText(num, { x: M - 3, y: topo - tamNum * 0.78, size: tamNum, font: F.fina, color: LARANJA });
    L.page.drawText('ARTIGO', { x: M, y: topo - tamNum * 0.78 - 16, size: 7.5, font: F.forte, color: CINZA });

    let y = L.escrever(titulo, { f: F.forte, tam: 7.5, cor: CINZA }, xT, topo, lT);
    y -= 4;
    y = L.escrever(a.epigrafe, { f: F.display, tam: 15, entrelinha: 19 }, xT, y, lT);
    y -= 8;
    L.y = y;
    for (const p of a.paragrafos) {
      for (const linha of L.linhas(p, corpo, lT)) {
        if (L.y - 14 < RODAPE + 10) L.garantir(30, D.leiTitulo);
        L.page.drawText(linha, { x: xT, y: L.y - corpo.tam, size: corpo.tam, font: corpo.f, color: L.tinta });
        L.y -= corpo.entrelinha!;
      }
      L.y -= 5;
    }
    if (a.cortado) L.y = L.escrever(D.leiCortado, { f: F.forte, tam: 8, cor: LARANJA }, xT, L.y, lT);
    L.y = (L.page === folha ? Math.min(L.y, topo - tamNum - 30) : L.y) - 12;
  });
  fecho(L, doc.oficial.length, 'artigos transcritos do texto oficial, palavra por palavra');
}

/**
 * O fecho de uma secção curta: um número enorme e o que ele conta, ancorado
 * em baixo, para a página não ficar com a metade de baixo vazia.
 */
function fecho(L: Livro, numero: number, rotulo: string): void {
  if (L.y - RODAPE < 230) return;
  const F = L.F;
  const base = RODAPE + 22;
  L.fioH(base + 150);
  const n = String(numero).padStart(2, '0');
  L.page.drawText(n, { x: M - 8, y: base, size: 150, font: F.fina, color: LARANJA });
  const x = M + F.fina.widthOfTextAtSize(n, 150) + 16;
  L.escrever(rotulo.toUpperCase(), { f: F.forte, tam: 9, entrelinha: 13, cor: L.apagado }, x, base + 40, A4.w - M - x);
}

/* ------------------------------------------------------ peças numeradas */

function pecas(L: Livro, lista: readonly Peca[], titulo: string, contador: { n: number }): void {
  const F = L.F;
  const texto: Estilo = { f: F.sans, tam: 10.2, entrelinha: 15.5 };
  for (const p of lista) {
    switch (p.tipo) {
      case 'subtitulo': {
        L.garantir(60, titulo);
        L.y -= 6;
        L.y = L.escrever(p.v.toUpperCase(), { f: F.forte, tam: 9, cor: LARANJA }, M, L.y, LARG);
        L.y -= 8;
        break;
      }
      case 'texto':
      case 'citacao': {
        const x = p.tipo === 'citacao' ? M + 16 : M;
        const w = LARG - (x - M);
        const e = p.tipo === 'citacao' ? { ...texto, f: F.fina, tam: 11.5, entrelinha: 16.5 } : texto;
        for (const linha of L.linhas(p.v, e, w)) {
          if (L.y - e.entrelinha! < RODAPE + 10) L.garantir(40, titulo);
          L.page.drawText(linha, { x, y: L.y - e.tam, size: e.tam, font: e.f, color: L.tinta });
          if (p.tipo === 'citacao') L.page.drawRectangle({ x: M, y: L.y - e.entrelinha! + 2, width: 2, height: e.entrelinha!, color: LARANJA });
          L.y -= e.entrelinha!;
        }
        L.y -= 9;
        break;
      }
      case 'ponto': {
        contador.n += 1;
        const xT = M + 74;
        const h = L.altura(p.v, texto, LARG - 74) + 26;
        L.garantir(Math.min(h, 160), titulo);
        L.fioH(L.y);
        const topo = L.y - 12;
        const folha = L.page;
        const n = String(contador.n).padStart(2, '0');
        L.page.drawText(n, { x: M - 2, y: topo - 26, size: 32, font: F.fina, color: LARANJA });
        L.y = topo;
        for (const linha of L.linhas(p.v, texto, LARG - 74)) {
          if (L.y - texto.entrelinha! < RODAPE + 10) L.garantir(40, titulo);
          L.page.drawText(linha, { x: xT, y: L.y - texto.tam, size: texto.tam, font: texto.f, color: L.tinta });
          L.y -= texto.entrelinha!;
        }
        L.y = (L.page === folha ? Math.min(L.y, topo - 30) : L.y) - 8;
        break;
      }
    }
  }
}

function paginaSimples(L: Livro, simples: readonly Peca[]): void {
  L.nova('preto');
  L.canto();
  L.cabecalho('03', D.simplesTitulo, D.simplesNota);
  // O primeiro parágrafo é a conclusão: em grande.
  const [primeiro, ...resto] = simples;
  if (primeiro && primeiro.tipo === 'texto') {
    L.y = L.escrever(primeiro.v, { f: L.F.fina, tam: 17, entrelinha: 23 }, M, L.y, LARG, 12);
    L.y -= 18;
    pecas(L, resto, D.simplesTitulo, { n: 0 });
  } else {
    pecas(L, simples, D.simplesTitulo, { n: 0 });
  }
  const pontos = simples.filter((p) => p.tipo === 'ponto').length;
  fecho(L, pontos || simples.length, pontos ? 'pontos essenciais desta resposta' : 'partes desta explicação');
}

function paginaPassos(L: Livro, doc: DocumentoCivico, passos: readonly Peca[]): void {
  L.nova('branco');
  L.canto();
  L.cabecalho('04', `${D.passosTitulo} / ${D.ondeTitulo}`);
  const contador = { n: 0 };
  const titulo = `${D.passosTitulo} / ${D.ondeTitulo}`;
  pecas(L, passos, titulo, contador);
  pecas(
    L,
    D.passosGerais.map((v) => ({ tipo: 'ponto', v }) as const),
    titulo,
    contador,
  );

  // Onde ir: as fontes desta resposta e os diplomas.
  const F = L.F;
  L.garantir(90, titulo);
  L.y -= 10;
  L.page.drawText(L.l(F.forte, D.ondeTitulo), { x: M, y: L.y - 9, size: 9, font: F.forte, color: LARANJA });
  L.y -= 18;
  L.y = L.escrever(D.fontesTitulo, { f: F.fina, tam: 22, entrelinha: 26 }, M, L.y, LARG);
  L.y -= 10;
  const vistos = new Set<string>();
  const todas = [
    ...doc.resposta.fontes.map((f) => ({ titulo: f.titulo, href: f.href, dominio: f.dominio, estado: f.estado })),
    ...[...new Map(doc.oficial.map((a) => [a.fonte.href, a])).values()].map((a) => {
      let dominio = '';
      try {
        dominio = new URL(a.fonte.href).hostname.replace(/^www\./, '');
      } catch {
        dominio = a.fonte.href;
      }
      return { titulo: `${a.titulo} — ${a.fonte.titulo}`, href: a.fonte.href, dominio, estado: false };
    }),
  ];
  const fontes = todas.filter((f) => !vistos.has(f.href) && vistos.add(f.href));
  if (fontes.length === 0) {
    L.y = L.escrever(D.semFontes, { f: F.sans, tam: 10, cor: L.apagado }, M, L.y, LARG);
    return;
  }
  fontes.forEach((f, i) => {
    L.garantir(46, titulo);
    L.fioH(L.y);
    const topo = L.y - 10;
    L.page.drawText(String(i + 1).padStart(2, '0'), { x: M, y: topo - 12, size: 14, font: F.fina, color: LARANJA });
    let y = L.escrever(f.titulo, { f: F.forte, tam: 9.5, entrelinha: 13 }, M + 40, topo, LARG - 100, 2);
    y = L.escrever(f.href, { f: F.sans, tam: 7.8, entrelinha: 11, cor: CINZA }, M + 40, y, LARG - 100, 2);
    L.ligacao(f.href, M + 40, y, LARG - 100, topo - y);
    if (f.estado) {
      const t = D.estado.toUpperCase();
      L.page.drawText(t, { x: A4.w - M - F.forte.widthOfTextAtSize(t, 7), y: topo - 9, size: 7, font: F.forte, color: LARANJA });
    }
    L.y = y - 8;
  });
  fecho(L, fontes.length, 'fontes para confirmar antes de agir');
}

/* ------------------------------------------------------------ contracapa */

function qrNaPagina(L: Livro, url: string, x: number, y: number, lado: number): void {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const n = modules.size;
  const margem = 4;
  const total = n + margem * 2;
  const m = lado / total;
  L.page.drawRectangle({ x, y, width: lado, height: lado, color: BRANCO });
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (modules.get(r, c)) {
        L.page.drawRectangle({ x: x + (c + margem) * m, y: y + lado - (r + margem + 1) * m, width: m + 0.05, height: m + 0.05, color: PRETO });
      }
    }
  }
}

function contracapa(L: Livro, doc: DocumentoCivico, site: string): void {
  L.nova('preto');
  const F = L.F;
  // O grande arco laranja no canto inferior direito.
  L.page.drawSvgPath(`M ${A4.w} ${A4.h - 300} A 300 300 0 0 0 ${A4.w - 300} ${A4.h} L ${A4.w} ${A4.h} Z`, { x: 0, y: A4.h, color: LARANJA });
  L.logo(M - 6, A4.h - M + 6, 118);
  let y = A4.h - 180;

  L.page.drawText(L.l(F.forte, D.contraFonte.toUpperCase()), { x: M, y: y - 9, size: 9, font: F.forte, color: LARANJA });
  y -= 24;
  const diplomas = [...new Map(doc.oficial.map((a) => [a.fonte.href, a])).values()];
  if (diplomas.length === 0) {
    y = L.escrever('Boletim da República de Moçambique', { f: F.fina, tam: 24, entrelinha: 29 }, M, y, LARG);
  }
  for (const a of diplomas) {
    y = L.escrever(`${a.titulo}`, { f: F.fina, tam: 24, entrelinha: 29 }, M, y, LARG);
    y = L.escrever(`${a.diploma} — ${a.fonte.titulo}`, { f: F.sans, tam: 9, cor: CINZA_NOITE }, M, y, LARG);
    const yl = L.escrever(a.fonte.href, { f: F.sans, tam: 8, cor: CINZA_NOITE }, M, y, LARG, 2);
    L.ligacao(a.fonte.href, M, yl, LARG, y - yl);
    y = yl - 14;
  }
  y -= 10;
  L.fioH(y);
  y -= 24;
  y = L.escrever(D.contraAviso, { f: F.fina, tam: 15, entrelinha: 21 }, M, y, LARG - 40);

  // Ligação e QR, por baixo, à esquerda do arco.
  const url = new URL('/civico', site).toString();
  const lado = 104;
  qrNaPagina(L, url, M, 96, lado);
  L.page.drawText(L.l(F.forte, D.contraLink.toUpperCase()), { x: M + lado + 20, y: 96 + lado - 10, size: 7.5, font: F.forte, color: CINZA_NOITE });
  const rot = url.replace(/^https?:\/\//, '');
  L.page.drawText(rot, { x: M + lado + 20, y: 96 + lado - 34, size: 18, font: F.fina, color: BRANCO });
  L.ligacao(url, M + lado + 20, 96 + lado - 40, F.fina.widthOfTextAtSize(rot, 18), 24);
  L.ligacao(url, M, 96, lado, lado);
}

export interface OpcoesDocumento {
  readonly data: Date;
  /** Origem pública do site (ex.: https://agoramoz.com). */
  readonly site: string;
}

export async function gerarDocumentoCivico(doc: DocumentoCivico, o: OpcoesDocumento): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${D.capaRotulo} — ${doc.pergunta}`.slice(0, 200));
  pdf.setAuthor('AGORAMOZ Cívico');
  pdf.setSubject('Consulta cívica: informação, não aconselhamento jurídico');
  pdf.setCreator('agoramoz.com/civico');
  pdf.setCreationDate(o.data);
  const [F, marca] = await Promise.all([carregarFontes(pdf), carregarMarca(pdf)]);
  const L = new Livro(pdf, F, marca, o.data);
  const { simples, passos } = repartir(doc.resposta.blocos);

  capa(L, doc);
  paginaLei(L, doc);
  paginaSimples(L, simples);
  paginaPassos(L, doc, passos);
  contracapa(L, doc, o.site);
  return pdf.save();
}
