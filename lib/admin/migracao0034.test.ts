import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mensagemDe } from './executar';

/**
 * 0034 — o conflito de revisão não pode usar 40001.
 *
 * O PostgREST repete sozinho, sem fim, uma transacção que falha com 40001
 * (serialization_failure). Em 10/12/2026 um segundo clique em «Publicar»
 * deixou o curso trancado por repetições e cada pedido acabava em 504.
 */

const MIG = readFileSync('supabase/migrations/0034_conflito_sem_repeticao.sql', 'utf-8');
const APLICAR = readFileSync('supabase/aplicar-0034.sql', 'utf-8');

describe('0034 — conflito de revisão sem repetição infinita', () => {
  it('aplicar-0034 é a migração palavra por palavra', () => {
    const fim = '-- ===== fim do cabeçalho: daqui para baixo é a migração 0034, sem alterações =====\n';
    expect(APLICAR.split(fim)[1]).toBe(MIG);
  });

  it('troca 40001 por PT409 em todas as funções públicas, a partir da definição de cada uma', () => {
    expect(MIG).toContain("p.prosrc like '%errcode = ''40001''%'");
    expect(MIG).toContain("replace(pg_get_functiondef(f.oid), 'errcode = ''40001''', 'errcode = ''PT409''')");
    expect(MIG).toContain("n.nspname = 'public'");
  });

  it('nenhuma migração posterior à 0034 volta a usar 40001', () => {
    const depois = readdirSync('supabase/migrations')
      .filter((f) => f.endsWith('.sql') && f > '0034')
      .filter((f) => !f.startsWith('0034'));
    for (const f of depois) {
      expect(readFileSync(`supabase/migrations/${f}`, 'utf-8'), f).not.toMatch(/errcode\s*=\s*'40001'/i);
    }
  });

  it('o admin traduz PT409 como traduzia 40001', () => {
    expect(mensagemDe('PT409', 'qualquer')).toMatch(/mudou entretanto/);
    expect(mensagemDe('40001', 'qualquer')).toMatch(/mudou entretanto/);
  });
});
