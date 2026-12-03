/**
 * O contrato dos botões do documento (Descarregar PDF, WhatsApp, LinkedIn).
 * Sem DOM: a decisão é pura e testada; o componente só a executa.
 *
 * - **Descarregar PDF:** descarrega o ficheiro, sempre.
 * - **WhatsApp / LinkedIn:** onde o browser partilha ficheiros
 *   (`navigator.canShare({ files })`, quase sempre o telemóvel), abre a folha
 *   de partilha com o PDF anexado. No computador, abre o WhatsApp com o resumo
 *   e o link assinado, ou o LinkedIn com o link assinado.
 * - **Nenhum botão morto:** sem link assinado (`CIVICO_LINK_SECRET` ausente),
 *   o WhatsApp leva a ligação para a página do Cívico e o LinkedIn não aparece
 *   onde não há partilha de ficheiros.
 */

export type Accao = 'descarregar' | 'whatsapp' | 'linkedin';

export type Plano =
  | { readonly tipo: 'ficheiro' }
  | { readonly tipo: 'partilhar-ficheiro' }
  | { readonly tipo: 'abrir'; readonly url: string };

export interface Capacidades {
  /** O browser partilha ficheiros (`navigator.canShare({ files })`). */
  readonly podeFicheiro: boolean;
  /** O servidor assina links (`CIVICO_LINK_SECRET`). */
  readonly partilhaPorLigacao: boolean;
}

export function botoesVisiveis(c: Capacidades): Accao[] {
  return c.podeFicheiro || c.partilhaPorLigacao ? ['descarregar', 'whatsapp', 'linkedin'] : ['descarregar', 'whatsapp'];
}

/** O link vem do POST; o WhatsApp no computador sem segredo não precisa de esperar por ele. */
export function precisaDoPdf(accao: Accao, c: Capacidades): boolean {
  if (accao === 'whatsapp' && !c.podeFicheiro) return c.partilhaPorLigacao;
  return true;
}

const MAX_RESUMO = 700;

export function urlWhatsApp(pergunta: string, resumo: string, ligacao: string): string {
  const corpo = resumo.length > MAX_RESUMO ? `${resumo.slice(0, MAX_RESUMO).trimEnd()}…` : resumo;
  return `https://wa.me/?text=${encodeURIComponent([`*${pergunta}*`, corpo, ligacao].join('\n\n'))}`;
}

export function urlLinkedIn(ligacao: string): string {
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(ligacao)}`;
}

/**
 * O que fazer ao clicar. `ligacao` é o link assinado do PDF (null sem
 * segredo, ou quando o pedido não cabe num link); `pagina` é /civico.
 */
export function planoDaAccao(
  accao: Accao,
  c: Capacidades,
  t: { readonly pergunta: string; readonly resumo: string; readonly ligacao: string | null; readonly pagina: string },
): Plano {
  if (accao === 'descarregar') return { tipo: 'ficheiro' };
  if (c.podeFicheiro) return { tipo: 'partilhar-ficheiro' };
  const destino = t.ligacao ?? t.pagina;
  return accao === 'whatsapp'
    ? { tipo: 'abrir', url: urlWhatsApp(t.pergunta, t.resumo, destino) }
    : { tipo: 'abrir', url: urlLinkedIn(destino) };
}
