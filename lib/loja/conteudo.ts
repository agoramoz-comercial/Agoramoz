import { z } from 'zod';
import type { Produto } from '@/content/loja/catalogo';
import type { Texto } from '@/content/types';

/**
 * Os textos de um produto escritos no painel (0050, `loja_produtos.conteudo`).
 * Regras puras: o formulário, a acção e a leitura pública usam as mesmas, para
 * que nada do que se grava possa depois não se conseguir mostrar.
 */

export const TIPOS_PRODUTO = ['servico', 'skill', 'pacote'] as const;
export const CORES_PRODUTO = ['azul', 'verde', 'amarelo', 'tinta'] as const;

/** Campos de uma frase ou parágrafo, com o tamanho máximo e se são obrigatórios. */
export const CAMPOS_TEXTO = {
  linha: { rotulo: 'Subtítulo', max: 160, obrigatorio: true, ajuda: 'Uma linha por baixo do nome.' },
  resultado: { rotulo: 'Resultado prometido', max: 400, obrigatorio: true, ajuda: 'O que a pessoa ganha, numa frase.' },
  descricao: { rotulo: 'Descrição', max: 1500, obrigatorio: true, ajuda: '' },
  garantia: { rotulo: 'Garantia', max: 600, obrigatorio: true, ajuda: 'Só o que a equipa cumpre mesmo.' },
  entrega: { rotulo: 'Entrega', max: 600, obrigatorio: true, ajuda: 'Como e quando recebe.' },
  requisitos: { rotulo: 'Requisitos', max: 600, obrigatorio: true, ajuda: 'O que precisa de ter do lado dele.' },
  urgencia: { rotulo: 'Prazo ou vagas', max: 400, obrigatorio: false, ajuda: 'Opcional. Só um prazo ou limite verdadeiro.' },
} as const;
export type CampoTexto = keyof typeof CAMPOS_TEXTO;

/** Campos em lista: um ponto por linha. */
export const CAMPOS_LISTA = {
  recebe: { rotulo: 'O que recebe', obrigatorio: true },
  bonus: { rotulo: 'Bónus', obrigatorio: false },
} as const;
export type CampoLista = keyof typeof CAMPOS_LISTA;
export const MAXIMO_PONTOS = 12;

const texto = (max: number) => z.object({ pt: z.string().min(1).max(max), en: z.string().min(1).max(max) });
const lista = (min: number) => z.array(texto(240)).min(min).max(MAXIMO_PONTOS);

export const esquemaConteudo = z.object({
  nome: z.string().min(2).max(80),
  tipo: z.enum(TIPOS_PRODUTO),
  cor: z.enum(CORES_PRODUTO),
  linha: texto(CAMPOS_TEXTO.linha.max),
  resultado: texto(CAMPOS_TEXTO.resultado.max),
  descricao: texto(CAMPOS_TEXTO.descricao.max),
  garantia: texto(CAMPOS_TEXTO.garantia.max),
  entrega: texto(CAMPOS_TEXTO.entrega.max),
  requisitos: texto(CAMPOS_TEXTO.requisitos.max),
  urgencia: texto(CAMPOS_TEXTO.urgencia.max).optional(),
  recebe: lista(1),
  bonus: lista(0),
});
export type ConteudoProduto = z.infer<typeof esquemaConteudo>;

/** Os campos do formulário, tal como foram escritos: servem para o voltar a mostrar depois de um erro. */
export type ValoresProduto = Readonly<Record<string, string>>;

const limpar = (v: FormDataEntryValue | null) => String(v ?? '').replace(/\r\n/g, '\n').trim();
const linhas = (v: string) => v.split('\n').map((l) => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);

export function lerFormulario(form: FormData): { ok: true; conteudo: ConteudoProduto } | { ok: false; erro: string } {
  const erro = (e: string) => ({ ok: false as const, erro: e });
  const v = (k: string) => limpar(form.get(k));
  const bruto: Record<string, unknown> = { nome: v('nome'), tipo: v('tipo'), cor: v('cor') };
  if (v('nome').length < 2 || v('nome').length > 80) return erro('O nome tem de ter entre 2 e 80 caracteres.');

  for (const [campo, c] of Object.entries(CAMPOS_TEXTO)) {
    const pt = v(`${campo}_pt`);
    // Sem tradução, a página inglesa mostra o português em vez de um buraco.
    const en = v(`${campo}_en`) || pt;
    if (!pt) {
      if (c.obrigatorio) return erro(`Preencha «${c.rotulo}» em português.`);
      if (en) return erro(`«${c.rotulo}» está em inglês mas falta em português.`);
      continue;
    }
    if (pt.length > c.max || en.length > c.max) return erro(`«${c.rotulo}» pode ter até ${c.max} caracteres.`);
    bruto[campo] = { pt, en };
  }
  for (const [campo, c] of Object.entries(CAMPOS_LISTA)) {
    const pt = linhas(v(`${campo}_pt`));
    const en = linhas(v(`${campo}_en`));
    if (c.obrigatorio && pt.length === 0) return erro(`Escreva pelo menos um ponto em «${c.rotulo}».`);
    if (pt.length > MAXIMO_PONTOS) return erro(`«${c.rotulo}» pode ter até ${MAXIMO_PONTOS} pontos.`);
    // Os pontos emparelham-se pela ordem: com números diferentes, a tradução ficaria trocada.
    if (en.length > 0 && en.length !== pt.length) return erro(`«${c.rotulo}» tem de ter o mesmo número de linhas em português e em inglês.`);
    if ([...pt, ...en].some((l) => l.length > 240)) return erro(`Cada ponto de «${c.rotulo}» pode ter até 240 caracteres.`);
    bruto[campo] = pt.map((l, i) => ({ pt: l, en: en[i] ?? l }));
  }
  const r = esquemaConteudo.safeParse(bruto);
  return r.success ? { ok: true, conteudo: r.data } : erro('Reveja os campos do produto.');
}

/** O caminho inverso: um produto em vigor → os valores iniciais do formulário. */
export function valoresDoProduto(p: Produto): ValoresProduto {
  const r: Record<string, string> = { nome: p.nome, tipo: p.tipo, cor: p.cor };
  const en = (x: Texto) => (x.en === x.pt ? '' : x.en);
  for (const campo of Object.keys(CAMPOS_TEXTO) as CampoTexto[]) {
    const x = p[campo];
    r[`${campo}_pt`] = x?.pt ?? '';
    r[`${campo}_en`] = x ? en(x) : '';
  }
  for (const campo of Object.keys(CAMPOS_LISTA) as CampoLista[]) {
    r[`${campo}_pt`] = p[campo].map((x) => x.pt).join('\n');
    r[`${campo}_en`] = p[campo].every((x) => x.en === x.pt) ? '' : p[campo].map((x) => x.en).join('\n');
  }
  return r;
}

/** «Oficina de IA para Direcções» → «oficina-de-ia-para-direccoes». É o endereço da página e não muda depois. */
export function enderecoDoProduto(nome: string): string | null {
  const s = nome
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  // «obrigado» é a página de agradecimento da compra.
  return s.length >= 3 && s !== 'obrigado' ? s : null;
}
