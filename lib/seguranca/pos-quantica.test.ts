import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Política pós-quântica (docs/SEGURANCA-POS-QUANTICA.md).
 *
 * O algoritmo de Grover reduz a força de chaves simétricas e de hashes para
 * metade. Por isso: HMAC e hashes só com SHA-256 ou mais, e segredos que
 * assinamos ou verificamos com 32 caracteres ou mais. Este teste impede que
 * uma alteração futura baixe a fasquia sem ninguém dar por isso.
 */

function ficheiros(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return nome === 'node_modules' ? [] : ficheiros(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

const codigo = ['lib', 'app'].flatMap(ficheiros).map((f) => [f, readFileSync(f, 'utf8')] as const);

describe('política pós-quântica', () => {
  it('não usa MD5 nem SHA-1', () => {
    const fracos = codigo.filter(([, t]) => /['"](md5|sha1|SHA-1)['"]/i.test(t)).map(([f]) => f);
    expect(fracos).toEqual([]);
  });

  it('não usa Math.random para segredos, tokens ou chaves', () => {
    const maus = codigo.filter(([, t]) => /(token|segredo|secret|chave|nonce)[^\n]{0,60}Math\.random/i.test(t)).map(([f]) => f);
    expect(maus).toEqual([]);
  });

  it('exige 32 caracteres ou mais em todos os *_SECRET', () => {
    const env = readFileSync('lib/config/env.ts', 'utf8');
    const linhas = env.split('\n').filter((l) => /^\s+[A-Z_]+_SECRET:\s*z\./.test(l));
    expect(linhas.length).toBeGreaterThan(0);
    for (const l of linhas) {
      const min = Number(/\.min\((\d+)/.exec(l)?.[1] ?? 0);
      expect(min, l.trim()).toBeGreaterThanOrEqual(32);
    }
  });
});
