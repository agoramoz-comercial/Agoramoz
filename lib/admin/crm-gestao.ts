/**
 * RECICLA-CRM-01 — Arquivar, apagar e recuperar no CRM (0048).
 * Vocabulário e regras puras de oportunidades, contactos e organizações,
 * partilhados pelos ecrãs, pela acção e pelos testes. A base volta a verificar.
 */
export const TIPOS_CRM = ['deals', 'contacts', 'organisations'] as const;
export type TipoCrm = (typeof TIPOS_CRM)[number];

export const ACCOES_CRM = ['arquivar', 'repor', 'apagar', 'recuperar', 'eliminar'] as const;
export type AccaoCrm = (typeof ACCOES_CRM)[number];

export const ARQUIVADOS = 'arquivados';
export const RECICLAGEM = 'reciclagem';
export type VistaCrm = 'activos' | typeof ARQUIVADOS | typeof RECICLAGEM;

interface Texto {
  readonly um: string;
  readonly varios: string;
  /** Terminação dos particípios: contacto arquivad-o, oportunidade arquivad-a. */
  readonly genero: 'o' | 'a';
  readonly lista: string;
}
export const TIPO: Readonly<Record<TipoCrm, Texto>> = {
  deals: { um: 'oportunidade', varios: 'oportunidades', genero: 'a', lista: '/admin/oportunidades' },
  contacts: { um: 'contacto', varios: 'contactos', genero: 'o', lista: '/admin/contactos' },
  organisations: { um: 'organização', varios: 'organizações', genero: 'a', lista: '/admin/organizacoes' },
};

/** O que cada papel pode fazer em cada vista, pela ordem dos botões. */
export function accoesCrm(vista: VistaCrm, papel: string): AccaoCrm[] {
  const admin = papel === 'admin';
  if (!admin && papel !== 'comercial') return [];
  if (vista === RECICLAGEM) return admin ? ['recuperar', 'eliminar'] : [];
  return [vista === ARQUIVADOS ? 'repor' : 'arquivar', ...(admin ? (['apagar'] as const) : [])];
}

/** A vista pedida no URL; a reciclagem só existe para a administração. */
export function lerVista(v: string | undefined, papel: string): VistaCrm {
  if (v === ARQUIVADOS) return ARQUIVADOS;
  return v === RECICLAGEM && papel === 'admin' ? RECICLAGEM : 'activos';
}

/** O endereço da lista em cada vista. No Pipeline os arquivados são «arquivadas». */
export function hrefVista(tipo: TipoCrm, vista: VistaCrm): string {
  if (vista === 'activos') return TIPO[tipo].lista;
  return `${TIPO[tipo].lista}?vista=${vista === ARQUIVADOS && tipo === 'deals' ? 'arquivadas' : vista}`;
}

export const quantos = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;

const juntar = (p: string[]) => (p.length < 2 ? p.join('') : `${p.slice(0, -1).join(', ')} e ${p[p.length - 1]}`);

export interface ImpactoCrm {
  readonly protegidos: number;
  readonly pessoas: number;
  readonly oportunidades: number;
  readonly diagnosticos: number;
}

/** O que o diálogo mostra antes de confirmar, com os números contados na base. */
export function descreverImpacto(tipo: TipoCrm, accao: AccaoCrm, i: ImpactoCrm): string[] {
  const linhas: string[] = [];
  const partes = [
    ...(i.pessoas ? [quantos(i.pessoas, 'pessoa', 'pessoas')] : []),
    ...(i.oportunidades ? [quantos(i.oportunidades, 'oportunidade', 'oportunidades')] : []),
    ...(i.diagnosticos ? [quantos(i.diagnosticos, 'diagnóstico', 'diagnósticos')] : []),
  ];
  if (partes.length > 0) {
    if (tipo === 'organisations') linhas.push(`Ficam no CRM, sem organização: ${juntar(partes)}.`);
    else linhas.push(`${accao === 'eliminar' ? 'Elimina' : 'Leva'} também ${juntar(partes)}.`);
  }
  if (i.protegidos > 0)
    linhas.push(
      `${quantos(i.protegidos, 'não vai ser apagado', 'não vão ser apagados')}: ${i.protegidos === 1 ? 'tem' : 'têm'} negócio ganho, proposta, factura ou encomenda.`,
    );
  return linhas;
}

/** A confirmação mostrada depois da acção, com os números que a base devolveu. */
export function mensagemCrm(tipo: TipoCrm, accao: AccaoCrm, feitos: number, ligados: number, mantidos: number): string {
  const { um, varios, genero: g } = TIPO[tipo];
  const p = (radical: string) => (feitos === 1 ? `${radical}${g}` : `${radical}${g}s`);
  const n = quantos(feitos, um, varios);
  const partes: string[] = [];
  if (feitos > 0) {
    partes.push(
      {
        arquivar: `${n} ${p('arquivad')}.`,
        repor: `${n} ${p('repost')} na lista.`,
        apagar: `${n} ${feitos === 1 ? 'passou' : 'passaram'} para a reciclagem.`,
        recuperar: `${n} ${p('recuperad')}.`,
        eliminar: `${n} ${p('eliminad')} de vez.`,
      }[accao],
    );
    if (ligados > 0) partes.push(`Com ${quantos(ligados, 'registo ligado', 'registos ligados')} (oportunidades e diagnósticos).`);
  }
  if (mantidos > 0)
    partes.push(
      `${quantos(mantidos, um, varios)} ${mantidos === 1 ? 'ficou' : 'ficaram'}: ${mantidos === 1 ? 'tem' : 'têm'} negócio ganho, proposta, factura ou encomenda.`,
    );
  return partes.join(' ');
}

/** `ok=apagar.2.1.0` no URL: só números e acções conhecidas viram texto. */
export function lerFeitoCrm(tipo: TipoCrm, ok: string | undefined): string | null {
  const m = /^([a-z]+)\.(\d{1,3})\.(\d{1,6})\.(\d{1,3})$/.exec(ok ?? '');
  if (!m || !ACCOES_CRM.includes(m[1] as AccaoCrm)) return null;
  return mensagemCrm(tipo, m[1] as AccaoCrm, Number(m[2]), Number(m[3]), Number(m[4])) || null;
}
