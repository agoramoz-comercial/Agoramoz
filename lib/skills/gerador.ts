/**
 * SKL-GEN-01 — Motor de criação de skills do ecossistema AGORAMOZ.
 *
 * Os três níveis seguem a «revelação progressiva» das Agent Skills (formato
 * aberto, adoptado pela Anthropic e por outras ferramentas):
 *   Nível 1 — metadados (`name` + `description` no YAML): sempre carregados;
 *             decidem QUANDO a skill entra. Custam poucas dezenas de tokens.
 *   Nível 2 — o corpo do SKILL.md: instruções, passos, exemplos, regras.
 *             Só entra quando a skill é accionada.
 *   Nível 3 — recursos agrupados (references/, scripts/, assets/): lidos ou
 *             executados só quando um passo precisa deles.
 * Uma skill «nível N» inclui tudo o que está abaixo dela.
 *
 * Uma só especificação gera o pacote para cada plataforma: Claude (Code, app,
 * API), Cursor, GitHub Copilot, Windsurf, AGENTS.md (Codex, Jules, Gemini CLI,
 * etc.) e instruções de projecto para Lovable e Base44, que não lêem pastas
 * de skills e recebem o mesmo conteúdo achatado num só texto.
 *
 * Puro e determinístico: corre no browser e nos testes, nada sai da máquina.
 */

import type { FicheiroZip } from './zip';

export type Nivel = 1 | 2 | 3;
export type Plataforma = 'claude' | 'cursor' | 'copilot' | 'windsurf' | 'agents' | 'lovable' | 'base44';

export const PLATAFORMAS: readonly { id: Plataforma; nome: string; onde: string }[] = [
  { id: 'claude', nome: 'Claude (Code, app, API)', onde: '.claude/skills/<nome>/ ou carregar o .zip em Definições → Capacidades' },
  { id: 'cursor', nome: 'Cursor', onde: '.cursor/rules/<nome>.mdc' },
  { id: 'copilot', nome: 'GitHub Copilot', onde: '.github/instructions/<nome>.instructions.md' },
  { id: 'windsurf', nome: 'Windsurf', onde: '.windsurf/rules/<nome>.md' },
  { id: 'agents', nome: 'AGENTS.md (Codex, Jules, Gemini CLI…)', onde: 'raiz do repositório' },
  { id: 'lovable', nome: 'Lovable', onde: 'Project settings → Knowledge (colar)' },
  { id: 'base44', nome: 'Base44', onde: 'Instruções da app / contexto do agente (colar)' },
];

export const NIVEIS: readonly { n: Nivel; nome: string; resumo: string }[] = [
  { n: 1, nome: 'Nível 1 — Essencial', resumo: 'Metadados + instruções num só SKILL.md. Para regras e processos curtos.' },
  { n: 2, nome: 'Nível 2 — Com referências', resumo: 'Junta documentos de referência (references/) que o agente só lê quando precisa.' },
  { n: 3, nome: 'Nível 3 — Completa', resumo: 'Junta scripts executáveis (scripts/) e modelos (assets/). Resultado repetível.' },
];

export interface Anexo {
  readonly nome: string;
  readonly conteudo: string;
}

export interface EspecSkill {
  readonly nome: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly quando: string;
  readonly nivel: Nivel;
  readonly instrucoes: string;
  readonly passos: readonly string[];
  readonly regras: readonly string[];
  readonly exemplos: string;
  readonly referencias: readonly Anexo[];
  readonly scripts: readonly Anexo[];
  readonly modelos: readonly Anexo[];
  readonly globs: string;
}

export const ESPEC_VAZIA: EspecSkill = {
  nome: '',
  titulo: '',
  descricao: '',
  quando: '',
  nivel: 1,
  instrucoes: '',
  passos: [],
  regras: [],
  exemplos: '',
  referencias: [],
  scripts: [],
  modelos: [],
  globs: '',
};

export const LIMITES = { nome: 64, descricao: 1024, linhasCorpo: 500 } as const;

const NOME_VALIDO = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FICHEIRO_VALIDO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;

/** «Proposta Comercial PT» → «proposta-comercial-pt». */
export function slugSkill(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMITES.nome)
    .replace(/-+$/, '');
}

export interface Problema {
  readonly campo: string;
  readonly mensagem: string;
  readonly grave: boolean;
}

export function descricaoCompleta(e: EspecSkill): string {
  const d = e.descricao.trim();
  const q = e.quando.trim();
  return q ? `${d}${/[.!?]$/.test(d) ? '' : '.'} Usar quando ${q.replace(/^usar quando\s*/i, '')}` : d;
}

/** As regras do formato Agent Skills + boas práticas. Graves bloqueiam o download. */
export function validar(e: EspecSkill): Problema[] {
  const p: Problema[] = [];
  const grave = (campo: string, mensagem: string) => p.push({ campo, mensagem, grave: true });
  const aviso = (campo: string, mensagem: string) => p.push({ campo, mensagem, grave: false });
  if (!e.nome) grave('nome', 'Dê um nome à skill.');
  else if (!NOME_VALIDO.test(e.nome)) grave('nome', 'O nome só leva minúsculas, números e hífens (ex.: proposta-comercial).');
  else if (e.nome.length > LIMITES.nome) grave('nome', `O nome tem no máximo ${LIMITES.nome} caracteres.`);
  if (/anthropic|claude/.test(e.nome)) grave('nome', 'O nome não pode conter «anthropic» nem «claude» (palavras reservadas).');
  const d = descricaoCompleta(e);
  if (!e.descricao.trim()) grave('descricao', 'Escreva o que a skill faz: é o que o agente lê para decidir usá-la.');
  if (d.length > LIMITES.descricao) grave('descricao', `A descrição (com «quando usar») passa de ${LIMITES.descricao} caracteres.`);
  if (/<[a-z/][^>]*>/i.test(d)) grave('descricao', 'A descrição não pode ter etiquetas XML/HTML.');
  if (!e.quando.trim()) aviso('quando', 'Diga QUANDO usar (pedidos, palavras, ficheiros). Sem isto a skill raramente é accionada.');
  if (!e.instrucoes.trim() && e.passos.length === 0) grave('instrucoes', 'Escreva as instruções ou pelo menos um passo.');
  if (e.regras.length === 0) aviso('regras', 'Sem regras: diga o que o agente nunca deve fazer (ex.: inventar números).');
  if (!e.exemplos.trim()) aviso('exemplos', 'Um exemplo de entrada → saída melhora muito a consistência.');
  const nomes = new Set<string>();
  const anexos: [string, readonly Anexo[], number][] = [
    ['referencias', e.referencias, 2],
    ['scripts', e.scripts, 3],
    ['modelos', e.modelos, 3],
  ];
  for (const [campo, lista, nivel] of anexos) {
    if (lista.length && e.nivel < nivel) aviso(campo, `Os ${campo} só entram no pacote a partir do nível ${nivel}.`);
    for (const a of lista) {
      if (!FICHEIRO_VALIDO.test(a.nome)) grave(campo, `Nome de ficheiro inválido: «${a.nome || '(vazio)'}».`);
      if (nomes.has(`${campo}/${a.nome}`)) grave(campo, `Ficheiro repetido: «${a.nome}».`);
      nomes.add(`${campo}/${a.nome}`);
      if (!a.conteudo.trim()) aviso(campo, `«${a.nome}» está vazio.`);
    }
  }
  if (e.nivel >= 2 && e.referencias.length === 0) aviso('referencias', 'Nível 2 sem referências: junte pelo menos um documento.');
  if (e.nivel === 3 && e.scripts.length === 0) aviso('scripts', 'Nível 3 sem scripts: junte pelo menos um script ou baixe o nível.');
  const linhas = corpo(e).split('\n').length;
  if (linhas > LIMITES.linhasCorpo) aviso('instrucoes', `O SKILL.md tem ${linhas} linhas; acima de ${LIMITES.linhasCorpo}, passe detalhe para references/.`);
  return p;
}

export const podeGerar = (e: EspecSkill): boolean => !validar(e).some((x) => x.grave);

function yamlTexto(s: string): string {
  return JSON.stringify(s.replace(/\s+/g, ' ').trim());
}

const refs = (e: EspecSkill) => (e.nivel >= 2 ? e.referencias : []);
const scr = (e: EspecSkill) => (e.nivel >= 3 ? e.scripts : []);
const mod = (e: EspecSkill) => (e.nivel >= 3 ? e.modelos : []);

/** O corpo (nível 2), comum a todas as plataformas. `base` é o prefixo dos caminhos dos recursos. */
export function corpo(e: EspecSkill, base = ''): string {
  const partes: string[] = [`# ${e.titulo.trim() || e.nome}`, '', e.descricao.trim()];
  if (e.quando.trim()) partes.push('', '## Quando usar', '', e.quando.trim());
  if (e.instrucoes.trim()) partes.push('', '## Instruções', '', e.instrucoes.trim());
  if (e.passos.length) partes.push('', '## Passos', '', ...e.passos.map((s, i) => `${i + 1}. ${s.trim()}`));
  if (e.regras.length) partes.push('', '## Regras', '', ...e.regras.map((r) => `- ${r.trim()}`));
  if (e.exemplos.trim()) partes.push('', '## Exemplos', '', e.exemplos.trim());
  const r = refs(e);
  const s = scr(e);
  const m = mod(e);
  if (r.length || s.length || m.length) {
    partes.push('', '## Recursos (ler só quando o passo precisar)', '');
    for (const a of r) partes.push(`- Referência: \`${base}references/${a.nome}\``);
    for (const a of s) partes.push(`- Script: \`${base}scripts/${a.nome}\` (executar; não carregar o código no contexto sem necessidade)`);
    for (const a of m) partes.push(`- Modelo: \`${base}assets/${a.nome}\``);
  }
  return partes.join('\n') + '\n';
}

/** Lovable e Base44 não lêem ficheiros soltos: tudo num texto só. */
function achatado(e: EspecSkill): string {
  const partes = [corpo(e).replace(/\n## Recursos[\s\S]*$/, '\n')];
  for (const a of refs(e)) partes.push(`\n---\n## Referência: ${a.nome}\n\n${a.conteudo.trim()}\n`);
  for (const a of mod(e)) partes.push(`\n---\n## Modelo: ${a.nome}\n\n${a.conteudo.trim()}\n`);
  return partes.join('');
}

function recursos(e: EspecSkill, prefixo: string): FicheiroZip[] {
  return [
    ...refs(e).map((a) => ({ caminho: `${prefixo}references/${a.nome}`, conteudo: a.conteudo })),
    ...scr(e).map((a) => ({ caminho: `${prefixo}scripts/${a.nome}`, conteudo: a.conteudo })),
    ...mod(e).map((a) => ({ caminho: `${prefixo}assets/${a.nome}`, conteudo: a.conteudo })),
  ];
}

/** Os ficheiros para uma plataforma, com os caminhos onde a ferramenta os procura. */
export function gerar(e: EspecSkill, plataforma: Plataforma): FicheiroZip[] {
  const desc = descricaoCompleta(e);
  const n = e.nome;
  switch (plataforma) {
    case 'claude':
      return [{ caminho: `${n}/SKILL.md`, conteudo: `---\nname: ${n}\ndescription: ${yamlTexto(desc)}\n---\n\n${corpo(e)}` }, ...recursos(e, `${n}/`)];
    case 'cursor': {
      const globs = e.globs.trim();
      return [
        {
          caminho: `.cursor/rules/${n}.mdc`,
          conteudo: `---\ndescription: ${yamlTexto(desc)}\nglobs: ${globs}\nalwaysApply: false\n---\n\n${corpo(e, `.cursor/rules/${n}/`)}`,
        },
        ...recursos(e, `.cursor/rules/${n}/`),
      ];
    }
    case 'copilot':
      return [
        {
          caminho: `.github/instructions/${n}.instructions.md`,
          conteudo: `---\napplyTo: ${yamlTexto(e.globs.trim() || '**')}\ndescription: ${yamlTexto(desc)}\n---\n\n${corpo(e, `.github/instructions/${n}/`)}`,
        },
        ...recursos(e, `.github/instructions/${n}/`),
      ];
    case 'windsurf':
      return [
        {
          caminho: `.windsurf/rules/${n}.md`,
          conteudo: `---\ntrigger: model_decision\ndescription: ${yamlTexto(desc)}\n---\n\n${corpo(e, `.windsurf/rules/${n}/`)}`,
        },
        ...recursos(e, `.windsurf/rules/${n}/`),
      ];
    case 'agents':
      return [
        { caminho: 'AGENTS.md', conteudo: `<!-- skill: ${n} -->\n${corpo(e, `skills/${n}/`).replace(/^# /, '## ').replace(/\n## /g, '\n### ')}` },
        ...recursos(e, `skills/${n}/`),
      ];
    case 'lovable':
      return [{ caminho: `lovable/${n}-knowledge.md`, conteudo: achatado(e) }];
    case 'base44':
      return [{ caminho: `base44/${n}-instrucoes.md`, conteudo: achatado(e) }];
  }
}

/** O pacote completo: uma pasta por plataforma escolhida + LEIA-ME com onde instalar. */
export function pacote(e: EspecSkill, plataformas: readonly Plataforma[]): FicheiroZip[] {
  const ficheiros: FicheiroZip[] = [];
  const leia = [`# ${e.nome} — pacote de instalação`, '', `Nível ${e.nivel}. Gerado pelo Criador de skills AGORAMOZ.`, ''];
  for (const p of plataformas) {
    const info = PLATAFORMAS.find((x) => x.id === p)!;
    leia.push(`- **${info.nome}**: pasta \`${p}/\` → copiar para ${info.onde}`);
    for (const f of gerar(e, p)) ficheiros.push({ caminho: `${p}/${f.caminho}`, conteudo: f.conteudo });
  }
  leia.push('', 'A skill entra sozinha quando o pedido corresponde à descrição (nível 1). Teste com 3 pedidos reais antes de partilhar.');
  return [{ caminho: 'LEIA-ME.md', conteudo: leia.join('\n') + '\n' }, ...ficheiros];
}
