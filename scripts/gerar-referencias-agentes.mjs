// Copia os módulos ZABATAINA usados pelos agentes de nível 3 para content/agentes/referencias.ts
// (o bundle do servidor não lê .claude/). Um teste confere que a cópia está igual.
import { readFileSync, writeFileSync } from 'node:fs';
const DIR = '.claude/skills/zabataina-3000/modules/';
export const MODULOS = {
  M06: 'M06-financial-intelligence-unit-economics-feasibility.md',
  M10: 'M10-sales-system-pipeline-revenue-operations.md',
  M20: 'M20-system-integration-orchestration-operating-manual.md',
};
const linhas = ['// GERADO por scripts/gerar-referencias-agentes.mjs — não editar à mão.', 'export const REFERENCIAS: Readonly<Record<string, string>> = {'];
for (const [id, f] of Object.entries(MODULOS)) linhas.push(`  ${id}: ${JSON.stringify(readFileSync(DIR + f, 'utf8'))},`);
linhas.push('};', '');
writeFileSync('content/agentes/referencias.ts', linhas.join('\n'));
