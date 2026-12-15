import { describe, expect, it } from 'vitest';
import { ESPEC_VAZIA, gerar, pacote, podeGerar, slugSkill, validar, type EspecSkill } from './gerador';
import { MODELOS_SKILL } from './modelos';
import { crc32, criarZip } from './zip';

const base: EspecSkill = { ...ESPEC_VAZIA, nome: 'teste-skill', titulo: 'Teste', descricao: 'Faz um teste.', quando: 'pedem um teste', instrucoes: 'Faça.' };

describe('SKL-GEN-01 gerador de skills', () => {
  it('slug: acentos e espaços', () => expect(slugSkill('Proposta Comercial — PT')).toBe('proposta-comercial-pt'));

  it('recusa nomes fora do formato e palavras reservadas', () => {
    expect(podeGerar({ ...base, nome: 'Má Skill' })).toBe(false);
    expect(podeGerar({ ...base, nome: 'minha-claude-skill' })).toBe(false);
    expect(podeGerar({ ...base, descricao: 'x <b>y</b>' })).toBe(false);
    expect(podeGerar(base)).toBe(true);
  });

  it('Claude: SKILL.md com frontmatter name/description e «Usar quando»', () => {
    const [f] = gerar(base, 'claude');
    expect(f!.caminho).toBe('teste-skill/SKILL.md');
    expect(f!.conteudo).toMatch(/^---\nname: teste-skill\ndescription: "Faz um teste\. Usar quando pedem um teste"\n---/);
  });

  it('o nível decide que recursos entram', () => {
    const e = { ...base, referencias: [{ nome: 'r.md', conteudo: 'r' }], scripts: [{ nome: 's.py', conteudo: 'print(1)' }] };
    expect(gerar({ ...e, nivel: 1 }, 'claude').map((f) => f.caminho)).toEqual(['teste-skill/SKILL.md']);
    expect(gerar({ ...e, nivel: 2 }, 'claude').map((f) => f.caminho)).toEqual(['teste-skill/SKILL.md', 'teste-skill/references/r.md']);
    expect(gerar({ ...e, nivel: 3 }, 'claude').map((f) => f.caminho)).toContain('teste-skill/scripts/s.py');
    expect(validar({ ...e, nivel: 1 }).some((p) => p.campo === 'referencias' && !p.grave)).toBe(true);
  });

  it('Cursor .mdc, Copilot, Windsurf e AGENTS.md nos caminhos certos', () => {
    expect(gerar(base, 'cursor')[0]!.caminho).toBe('.cursor/rules/teste-skill.mdc');
    expect(gerar(base, 'cursor')[0]!.conteudo).toContain('alwaysApply: false');
    expect(gerar(base, 'copilot')[0]!.caminho).toBe('.github/instructions/teste-skill.instructions.md');
    expect(gerar(base, 'windsurf')[0]!.conteudo).toContain('trigger: model_decision');
    expect(gerar(base, 'agents')[0]!.caminho).toBe('AGENTS.md');
  });

  it('Lovable e Base44 recebem tudo achatado num ficheiro', () => {
    const e = { ...base, nivel: 2 as const, referencias: [{ nome: 'precos.md', conteudo: 'TABELA' }] };
    const l = gerar(e, 'lovable');
    expect(l).toHaveLength(1);
    expect(l[0]!.conteudo).toContain('TABELA');
    expect(l[0]!.conteudo).not.toContain('references/');
  });

  it('pacote leva LEIA-ME e uma pasta por plataforma', () => {
    const p = pacote(base, ['claude', 'base44']);
    expect(p[0]!.caminho).toBe('LEIA-ME.md');
    expect(p.map((f) => f.caminho)).toEqual(['LEIA-ME.md', 'claude/teste-skill/SKILL.md', 'base44/base44/teste-skill-instrucoes.md']);
  });

  it('os modelos da casa são válidos', () => {
    for (const m of MODELOS_SKILL)
      expect(
        validar(m.espec).filter((p) => p.grave),
        m.id,
      ).toEqual([]);
  });
});

describe('SKL-ZIP-01 zip', () => {
  it('crc32 conhecido', () => expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926));
  it('assinaturas e contagem', () => {
    const z = criarZip([
      { caminho: 'a.txt', conteudo: 'olá' },
      { caminho: 'b/c.md', conteudo: '' },
    ]);
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(z.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(z.length - 12, true)).toBe(2);
  });
});
