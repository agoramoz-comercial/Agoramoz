import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TABELAS_ARQUIVO, TABELAS_RASCUNHO, confirmaApagar, mensagemErro, podeApagar, podeArquivar } from './registos';

const MIG = readFileSync('supabase/migrations/0026_arquivo_e_textos_site.sql', 'utf-8');
const APLICAR = readFileSync('supabase/aplicar-0026.sql', 'utf-8');

describe('0026 — arquivar, apagar rascunhos e textos do site', () => {
  it('aplicar-0026 é a migração palavra por palavra', () => {
    const fim = '-- ===== fim do cabeçalho: daqui para baixo é a migração 0026, sem alterações =====\n';
    expect(APLICAR.split(fim)[1]).toBe(MIG);
  });

  it('as listas fechadas do código e da base são as mesmas', () => {
    for (const t of TABELAS_ARQUIVO) expect(MIG).toContain(`'${t}'`);
    for (const t of TABELAS_RASCUNHO) expect(MIG).toContain(`'${t}'`);
    expect(MIG).toContain("raise exception 'tabela_nao_permitida'");
  });

  it('apagar e publicar textos são só de admin; arquivar é de admin e comercial', () => {
    expect(MIG).toMatch(/apagar_rascunho[\s\S]*?exigir_papel\(array\['admin'\]/);
    expect(MIG).toMatch(/guardar_texto_site[\s\S]*?exigir_papel\(array\['admin'\]/);
    expect(podeApagar('admin')).toBe(true);
    expect(podeApagar('comercial')).toBe(false);
    expect(podeArquivar('comercial')).toBe(true);
    expect(podeArquivar('leitura')).toBe(false);
  });

  it('cada acção fica no audit_log e o público só lê textos publicados', () => {
    expect(MIG.match(/insert into public\.audit_log/g)?.length).toBeGreaterThanOrEqual(3);
    expect(MIG).toContain('for select using (publicado_em is not null)');
    expect(MIG).toMatch(/revoke all on function public\.apagar_rascunho\(text, uuid\) from public, anon/);
  });

  it('apagar exige o nome exacto', () => {
    expect(confirmaApagar('Inquérito A', 'Inquérito A ')).toBe(true);
    expect(confirmaApagar('Inquérito A', 'inquérito a')).toBe(false);
    expect(confirmaApagar('  ', '  ')).toBe(false);
  });

  it('erros da base viram mensagens claras, nunca o texto cru', () => {
    expect(mensagemErro('23503')).toMatch(/Arquive/);
    expect(mensagemErro('42883')).toMatch(/0026/);
    expect(mensagemErro('xyz')).toBe('Não foi possível concluir a acção.');
  });
});
