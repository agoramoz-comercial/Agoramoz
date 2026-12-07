import { z } from 'zod';

/**
 * REL-01 — O relatório que acompanha cada resposta de agente: conclusão em
 * título, números-chave com etiqueta de verdade, um gráfico, uma tabela, um
 * mapa por país e as fontes. Tudo opcional e validado: o que vier fora do
 * formato cai, em vez de partir a resposta.
 */

export const ETIQUETAS = ['VERIFIED', 'ESTIMATE', 'ASSUMPTION', 'HYPOTHESIS', 'UNKNOWN'] as const;
const txt = (max: number) => z.string().trim().min(1).max(max);
const numero = z.union([
  z.number().finite(),
  z
    .string()
    .trim()
    .regex(/^-?[\d\s.,]+$/)
    .transform((s) => Number(s.replace(/\s/g, '').replace(',', '.'))),
]);

const kpi = z.object({
  rotulo: txt(80),
  valor: z.union([z.number().finite(), txt(30)]),
  unidade: z.string().trim().max(20).optional(),
  etiqueta: z.enum(ETIQUETAS).catch('UNKNOWN'),
  fonte: z.string().trim().max(200).optional(),
});
const grafico = z.object({
  titulo: txt(120),
  unidade: z.string().trim().max(30).default(''),
  series: z
    .array(z.object({ rotulo: txt(60), valor: numero }))
    .min(2)
    .max(15),
  fonte: z.string().trim().max(200).optional(),
});
const tabela = z.object({
  titulo: z.string().trim().max(120).default(''),
  colunas: z.array(txt(40)).min(2).max(6),
  linhas: z
    .array(
      z
        .array(z.union([z.string().max(200), z.number()]).transform(String))
        .min(2)
        .max(6),
    )
    .min(1)
    .max(30),
});
const fonte = z.object({ titulo: txt(200), url: z.string().url().max(500).optional() });

export const relatorioSchema = z.object({
  titulo: txt(160),
  kpis: z.array(kpi).max(4).catch([]),
  grafico: grafico.optional().catch(undefined),
  tabela: tabela.optional().catch(undefined),
  paises: z
    .record(z.string().regex(/^[A-Za-z]{2}$/), numero)
    .optional()
    .catch(undefined),
  paisesRotulo: z.string().trim().max(60).optional(),
  fontes: z.array(fonte).max(15).catch([]),
});
export type Relatorio = z.infer<typeof relatorioSchema>;

/** O relatório vindo do modelo, ou null se não vier ou estiver fora do formato. */
export function lerRelatorio(bruto: unknown): Relatorio | null {
  const r = relatorioSchema.safeParse(bruto);
  return r.success ? r.data : null;
}

export const INSTRUCAO_RELATORIO = [
  'Junta SEMPRE "relatorio" ao JSON: {"titulo": a conclusão numa frase (não o tema),',
  '"kpis": até 4 {"rotulo","valor","unidade","etiqueta": VERIFIED|ESTIMATE|ASSUMPTION|HYPOTHESIS|UNKNOWN,"fonte"},',
  '"grafico": {"titulo","unidade","series":[{"rotulo","valor":número}],"fonte"} só com números reais,',
  '"tabela": {"titulo","colunas":[...],"linhas":[[...]]}, "paises": {"MZ": número, ...} (ISO alfa-2) quando os dados forem por país,',
  '"paisesRotulo": o que os números do mapa medem, "fontes": [{"titulo","url"}]}.',
  'VERIFIED só para números do CONTEXTO ou de uma fonte com URL. Sem números reais, omite grafico e paises: nunca inventes.',
].join(' ');
