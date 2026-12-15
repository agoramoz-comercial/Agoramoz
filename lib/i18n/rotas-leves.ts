/**
 * IDIOMA-AUTO-02 — A lista das rotas com versão inglesa, em forma leve para o
 * middleware (runtime Edge): sem importar o registo de conteúdos. Um teste
 * exige que seja igual a `ROTAS_BILINGUES` (lib/i18n/rotas.ts); quando uma
 * página nova ganhar par em inglês, acrescenta-se aqui também.
 */
export const ROTAS_COM_INGLES: ReadonlySet<string> = new Set([
  '/',
  '/diagnostico',
  '/solucoes',
  '/solucoes/websites-avancados',
  '/solucoes/software-empresarial',
  '/solucoes/automacao-de-processos',
  '/solucoes/agentes-ia',
  '/solucoes/integracao-de-sistemas',
  '/solucoes/infraestrutura-digital',
  '/solucoes/estabilizacao-e-evolucao',
  '/global',
  '/global/ch',
  '/global/sg',
  '/global/us',
  '/global/uk',
  '/global/de',
  '/global/fr',
  '/global/ae',
  '/global/sa',
  '/global/za',
  '/global/ca',
  '/news',
  '/marcar',
  '/como-trabalhamos',
  '/contactos',
  '/sobre',
  '/faq',
  '/diagnostico/pagos',
  '/diagnostico/pagos/diagnostico-express',
  '/diagnostico/pagos/diagnostico-completo',
  '/diagnostico/pagos/diagnostico-90-dias',
  '/casos',
  '/matrix',
]);
