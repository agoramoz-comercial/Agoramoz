/**
 * CONTEUDOS-01 — Arquivar, repor e eliminar rascunhos de propostas, artigos e
 * anúncios (0049). Vocabulário e regras puras, partilhados pelos ecrãs, pela
 * acção e pelos testes. A base volta a verificar tudo.
 */
import { quantos } from './crm-gestao';

export const TIPOS_CONTEUDO = ['propostas', 'news_artigos', 'news_anuncios'] as const;
export type TipoConteudo = (typeof TIPOS_CONTEUDO)[number];

export const ACCOES_CONTEUDO = ['arquivar', 'repor', 'eliminar'] as const;
export type AccaoConteudo = (typeof ACCOES_CONTEUDO)[number];

export const ARQUIVADOS = 'arquivados';
export type VistaConteudo = 'activos' | typeof ARQUIVADOS;

interface Texto {
  readonly um: string;
  readonly varios: string;
  readonly genero: 'o' | 'a';
  readonly lista: string;
  /** Porque é que alguns não se eliminam, no singular e no plural. */
  readonly motivo: readonly [string, string];
}
export const CONTEUDO: Readonly<Record<TipoConteudo, Texto>> = {
  propostas: { um: 'proposta', varios: 'propostas', genero: 'a', lista: '/admin/propostas', motivo: ['já foi enviada', 'já foram enviadas'] },
  news_artigos: { um: 'artigo', varios: 'artigos', genero: 'o', lista: '/admin/news', motivo: ['já foi publicado', 'já foram publicados'] },
  news_anuncios: { um: 'anúncio', varios: 'anúncios', genero: 'o', lista: '/admin/news/publicidade', motivo: ['tem histórico', 'têm histórico'] },
};

/** Arquivar e repor: admin e comercial. Eliminar: só admin, e nunca anúncios. */
export function accoesConteudo(tipo: TipoConteudo, vista: VistaConteudo, papel: string): AccaoConteudo[] {
  if (papel !== 'admin' && papel !== 'comercial') return [];
  return [vista === ARQUIVADOS ? 'repor' : 'arquivar', ...(papel === 'admin' && tipo !== 'news_anuncios' ? (['eliminar'] as const) : [])];
}

export function hrefConteudo(tipo: TipoConteudo, vista: VistaConteudo): string {
  if (vista === 'activos') return CONTEUDO[tipo].lista;
  return `${CONTEUDO[tipo].lista}?${tipo === 'news_artigos' ? 'estado=arquivado' : `vista=${ARQUIVADOS}`}`;
}

export interface ImpactoConteudo {
  readonly protegidos: number;
  readonly no_ar: number;
}

/** O que o diálogo mostra antes de confirmar, com os números contados na base. */
export function descreverImpactoConteudo(tipo: TipoConteudo, accao: AccaoConteudo, i: ImpactoConteudo): string[] {
  if (accao === 'arquivar' && i.no_ar > 0)
    return [`${i.no_ar === 1 ? '1 está no ar e sai' : `${i.no_ar} estão no ar e saem`} do jornal.`];
  if (accao === 'eliminar' && i.protegidos > 0)
    return [`${quantos(i.protegidos, 'não vai ser eliminad', 'não vão ser eliminad')}${CONTEUDO[tipo].genero}${i.protegidos === 1 ? '' : 's'}: ${CONTEUDO[tipo].motivo[i.protegidos === 1 ? 0 : 1]}.`];
  return [];
}

/** A confirmação mostrada depois da acção, com os números que a base devolveu. */
export function mensagemConteudo(tipo: TipoConteudo, accao: AccaoConteudo, feitos: number, mantidos: number): string {
  const { um, varios, genero: g, motivo } = CONTEUDO[tipo];
  const partes: string[] = [];
  if (feitos > 0) {
    const s = `${g}${feitos === 1 ? '' : 's'}`;
    const n = quantos(feitos, um, varios);
    const depois = { propostas: '', news_artigos: ' como rascunho', news_anuncios: `, desligad${s}` }[tipo];
    partes.push({ arquivar: `${n} arquivad${s}.`, repor: `${n} repost${s}${depois}.`, eliminar: `${n} eliminad${s} de vez.` }[accao]);
  }
  if (mantidos > 0)
    partes.push(`${quantos(mantidos, um, varios)} ${mantidos === 1 ? 'ficou' : 'ficaram'}: ${motivo[mantidos === 1 ? 0 : 1]}.`);
  return partes.join(' ');
}

/** `ok=eliminar.2.1` no URL: só números e acções conhecidas viram texto. */
export function lerFeitoConteudo(tipo: TipoConteudo, ok: string | undefined): string | null {
  const m = /^([a-z]+)\.(\d{1,3})\.(\d{1,3})$/.exec(ok ?? '');
  if (!m || !ACCOES_CONTEUDO.includes(m[1] as AccaoConteudo)) return null;
  return mensagemConteudo(tipo, m[1] as AccaoConteudo, Number(m[2]), Number(m[3])) || null;
}
