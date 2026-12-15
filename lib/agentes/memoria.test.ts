import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RPC } from '@/lib/admin/rpc';
import { resumoMemoria, textoMemoria, type Memoria } from './memoria';

const vazia: Memoria = { notas: [], decisoes: [], episodios: [] };

describe('MEM-02 memória dos agentes', () => {
  it('vazia diz que é o primeiro pedido', () => expect(textoMemoria(vazia)).toMatch(/ainda vazia/));

  it('junta notas, decisões com motivo e episódios, com data', () => {
    const t = textoMemoria({
      notas: [{ id: '1', agente: '*', nota: 'Sem descontos sem a direcção.', criado_em: '2026-12-01T10:00:00Z' }],
      decisoes: [{ titulo: 'Enviar e-mail a 50 leads', estado: 'recusada', nota_decisao: 'Lista não validada', decidido_em: '2026-12-02T10:00:00Z' }],
      episodios: [{ pergunta: 'Qual o pipeline?', resposta: 'x'.repeat(1000), criado_em: '2026-12-03T10:00:00Z' }],
    });
    expect(t).toContain('[2026-12-01] Sem descontos sem a direcção.');
    expect(t).toContain('RECUSADA: Enviar e-mail a 50 leads — motivo: Lista não validada');
    expect(t).toContain('não repitas propostas já recusadas');
    expect(t.length).toBeLessThan(1500);
  });

  it('resumo conta as camadas', () => expect(resumoMemoria(vazia)).toBe('0 nota(s), 0 decisão(ões), 0 pedido(s) recente(s)'));
});

describe('MEM-01 migração 0043', () => {
  const sql = readFileSync('supabase/migrations/0043_agentes_memoria.sql', 'utf8');
  it('RLS ligada, só leitura para a equipa, escrita só por funções de admin com auditoria', () => {
    expect(sql).toContain('enable row level security');
    expect(sql).toMatch(/revoke all on public\.agentes_memoria from public, anon, authenticated/);
    expect(sql.match(/exigir_papel\(array\['admin'\]/g)).toHaveLength(2);
    expect(sql.match(/insert into public\.audit_log/g)).toHaveLength(2);
  });
  it('as funções estão declaradas no RPC', () => {
    expect(RPC.memoria_agente_guardar).toEqual(['p_agente', 'p_nota']);
    expect(RPC.memoria_agente_arquivar).toEqual(['p_id']);
  });
});
