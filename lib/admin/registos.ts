/**
 * Arquivar, repor e apagar rascunhos (0026). A lista de tabelas é fechada
 * aqui e na base (as RPCs recusam qualquer outra). Arquivar: admin e
 * comercial. Apagar de vez: só admin, só rascunhos sem dependências.
 */
export const TABELAS_ARQUIVO = [
  'organisations', 'contacts', 'diagnostics', 'deals', 'propostas', 'cursos',
  'news_anuncios', 'questionnaires', 'ceno_stakeholders',
  'gab_decisoes', 'gab_prioridades', 'gab_projetos', 'gab_pessoas',
] as const;
export type TabelaArquivo = (typeof TABELAS_ARQUIVO)[number];

export const TABELAS_RASCUNHO = ['news_artigos', 'propostas', 'cursos', 'questionnaires'] as const;
export type TabelaRascunho = (typeof TABELAS_RASCUNHO)[number];

export const podeApagar = (papel: string): boolean => papel === 'admin';
export const podeArquivar = (papel: string): boolean => papel === 'admin' || papel === 'comercial';

/** Mensagens para cada código das RPCs (nunca o texto cru da base). */
export function mensagemErro(codigo: string | undefined): string {
  switch (codigo) {
    case '42501':
      return 'Sem permissão para esta acção.';
    case 'P0002':
      return 'O registo já não existe.';
    case '23503':
      return 'Tem registos ligados (respostas, propostas ou reuniões). Arquive em vez de apagar.';
    case '22023':
      return 'Só se apagam rascunhos. Arquive este registo.';
    case 'PGRST202':
    case '42883':
      return 'Falta a migração 0026 na base de dados (aplicar-0026.sql).';
    default:
      return 'Não foi possível concluir a acção.';
  }
}

/** Confirmação de apagar: escreve-se o nome exacto (espaços nas pontas ignorados). */
export const confirmaApagar = (nome: string, escrito: string): boolean =>
  nome.trim().length > 0 && nome.trim() === escrito.trim();
