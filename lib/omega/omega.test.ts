import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { atrasoSegundos, chaveIdempotencia, ESTADOS, podeCancelar, podeRepetir, podeTransitar, TRANSICOES } from './execucao';
import { verificarIntegracao } from './integracoes';
import { correrAgente, equipaHeuristica, MAX_EQUIPA, planearEquipa, validarEquipa } from './orquestrador';
import { proximoPasso, REGISTO } from './proximo-passo';
import { AGENTES_OMEGA, agenteOmega, executavel } from './registo-agentes';

const SQL = readFileSync('supabase/migrations/0046_omega.sql', 'utf-8');

describe('OMX-AG registo dos 36 agentes', () => {
  it('tem 36 agentes, ids OX-01…OX-36, sem repetidos', () => {
    expect(AGENTES_OMEGA).toHaveLength(36);
    expect(AGENTES_OMEGA.map((a) => a.id)).toEqual(Array.from({ length: 36 }, (_, i) => `OX-${String(i + 1).padStart(2, '0')}`));
  });

  it('cada contrato tem os 15 campos do §5', () => {
    const campos = [
      'agent_id',
      'agent_name',
      'agent_role',
      'agent_objective',
      'allowed_tools',
      'prohibited_actions',
      'input_schema',
      'output_schema',
      'required_permissions',
      'approval_policy',
      'execution_timeout',
      'retry_policy',
      'memory_scope',
      'evaluation_criteria',
      'version',
    ];
    for (const a of AGENTES_OMEGA) for (const c of campos) expect(a.contrato, `${a.id}.${c}`).toHaveProperty(c);
  });

  it('NO FAKE AGENTS: sem base real nunca é IMPLEMENTED; LinkedIn e WhatsApp ficam BLOCKED', () => {
    for (const a of AGENTES_OMEGA) if (!a.agente_base) expect(['PENDING', 'BLOCKED']).toContain(a.estado_impl);
    expect(agenteOmega('OX-15')!.estado_impl).toBe('BLOCKED');
    expect(agenteOmega('OX-17')!.estado_impl).toBe('BLOCKED');
    expect(executavel(agenteOmega('OX-17')!)).toBe(false);
  });
});

describe('OMX-EX motor de execução', () => {
  it('terminais não saem; transições inválidas recusadas', () => {
    expect(TRANSICOES.SUCCEEDED).toEqual([]);
    expect(TRANSICOES.CANCELLED).toEqual([]);
    expect(podeTransitar('CREATED', 'SUCCEEDED')).toBe(false);
    expect(podeTransitar('RUNNING', 'SUCCEEDED')).toBe(true);
    expect(podeCancelar('SUCCEEDED')).toBe(false);
  });

  it('a base repete exactamente as mesmas transições', () => {
    const corpoT = SQL.slice(SQL.indexOf('omega_transicao_valida(p_de'));
    for (const de of ESTADOS) for (const para of TRANSICOES[de]) expect(corpoT, `${de}→${para}`).toContain(`('${de}', '${para}')`);
    const corpo = SQL.slice(SQL.indexOf('omega_transicao_valida(p_de'), SQL.indexOf('$$;', SQL.indexOf('omega_transicao_valida(p_de')));
    const pares = [...corpo.matchAll(/\('([A-Z_]+)', '([A-Z_]+)'\)/g)].filter((m) => (ESTADOS as readonly string[]).includes(m[1]!));
    const total = ESTADOS.reduce((n, e) => n + TRANSICOES[e].length, 0);
    expect(pares.length).toBe(total);
  });

  it('backoff exponencial limitado a 1 hora', () => {
    expect([1, 2, 3, 4].map(atrasoSegundos)).toEqual([30, 60, 120, 240]);
    expect(atrasoSegundos(20)).toBe(3600);
  });

  it('acções externas nunca se repetem sem confirmar', () => {
    expect(podeRepetir({ estado: 'FAILED', tentativas: 1, max_tentativas: 3, externa: true })).toBe(false);
    expect(podeRepetir({ estado: 'FAILED', tentativas: 1, max_tentativas: 3, externa: false })).toBe(true);
    expect(podeRepetir({ estado: 'FAILED', tentativas: 3, max_tentativas: 3, externa: false })).toBe(false);
  });

  it('idempotência: a mesma intenção dá a mesma chave; outro dia, outra', () => {
    const a = chaveIdempotencia('OX-09', '  Plano   de 180 dias ', '2026-12-20');
    expect(a).toBe(chaveIdempotencia('OX-09', 'plano de 180 dias', '2026-12-20'));
    expect(a).not.toBe(chaveIdempotencia('OX-09', 'plano de 180 dias', '2026-12-21'));
    expect(a.length).toBeGreaterThanOrEqual(16);
  });
});

describe('OMX-ORQ orquestrador', () => {
  it('equipa mínima, executável, com revisor e sem o próprio orquestrador', () => {
    const ids = equipaHeuristica('Estudo de concorrência e preços para o mercado de Maputo');
    const v = validarEquipa(ids);
    expect(v.executaveis.length).toBeGreaterThan(0);
    expect(v.executaveis.length).toBeLessThanOrEqual(MAX_EQUIPA);
    expect(v.executaveis.every(executavel)).toBe(true);
    expect(validarEquipa(['OX-01', 'OX-17', 'OX-09', 'OX-09']).executaveis.map((a) => a.id)).toEqual(['OX-09']);
    expect(validarEquipa(['OX-17']).recusados).toEqual(['OX-17']);
  });

  it('sem motor usa a heurística e di-lo', async () => {
    const p = await planearEquipa('Plano de marketing no LinkedIn', null);
    expect(p.origem).toBe('heuristica');
    expect(p.equipa.length).toBeGreaterThan(0);
  });

  it('o motor que escolhe agentes bloqueados é corrigido', async () => {
    const p = await planearEquipa('x', async () => ({ agentes: ['OX-17', 'OX-07'], justificacao: 'finanças e whatsapp' }));
    expect(p.origem).toBe('motor');
    expect(p.equipa.map((a) => a.id)).toEqual(['OX-07']);
    expect(p.recusados).toEqual(['OX-17']);
  });

  it('saída inválida duas vezes → falha; válida → aceite', async () => {
    const a = agenteOmega('OX-09')!;
    const mau = await correrAgente(a, 'Plano de 180 dias', '', async () => ({ resumo: 'x' }));
    expect(mau).toMatchObject({ ok: false, codigo: 'formato' });
    const bom = await correrAgente(a, 'Plano de 180 dias', '', async () => ({ resumo: 'Plano em três fases', entregaveis: ['Fase 1: …'] }));
    expect(bom.ok).toBe(true);
    const bloqueado = await correrAgente(agenteOmega('OX-17')!, 'Responder', '', async () => ({}));
    expect(bloqueado).toMatchObject({ ok: false, codigo: 'nao_executavel' });
  });
});

describe('OMX-INT integrações', () => {
  const f200 = async () => ({ status: 200 });
  it('sem variáveis: NOT_CONFIGURED, sem chamar o fornecedor', async () => {
    let chamou = false;
    const v = await verificarIntegracao('nvidia', {}, async () => {
      chamou = true;
      return { status: 200 };
    });
    expect(v.estado).toBe('NOT_CONFIGURED');
    expect(chamou).toBe(false);
  });
  it('AVAILABLE só com resposta 2xx; 401 pede permissão', async () => {
    expect((await verificarIntegracao('n8n', { N8N_BASE_URL: 'https://n', N8N_API_KEY: 'k'.repeat(20) }, f200)).estado).toBe('AVAILABLE');
    expect((await verificarIntegracao('n8n', { N8N_BASE_URL: 'https://n', N8N_API_KEY: 'k'.repeat(20) }, async () => ({ status: 401 }))).estado).toBe(
      'PERMISSION_REQUIRED',
    );
  });
  it('NVIDIA com chave boa mas motor desligado fica BLOCKED', async () => {
    expect((await verificarIntegracao('nvidia', { NVIDIA_API_KEY: 'nvapi-xxxxxxxxxxxxxxxxxxxx', AGENTES_ENGINE: 'mesa' }, f200)).estado).toBe('BLOCKED');
  });
  it('o diagnóstico nunca contém o segredo', async () => {
    const segredo = 'nvapi-SEGREDO-0123456789';
    const v = await verificarIntegracao('nvidia', { NVIDIA_API_KEY: segredo, AGENTES_ENGINE: 'nvidia' }, async () => ({ status: 500 }));
    expect(v.diagnostico).not.toContain(segredo);
  });
});

describe('OMX-NEXT próximo passo', () => {
  it('sem tabelas, o passo é aplicar a 0046', () => {
    expect(proximoPasso({ tabelasExistem: false, integracoes: {} })?.origem).toBe('OMX-002');
  });
  it('depois, a integração prioritária em falta (NVIDIA antes de LinkedIn)', () => {
    const p = proximoPasso({ tabelasExistem: true, integracoes: { linkedin: 'NOT_CONFIGURED', nvidia: 'NOT_CONFIGURED', supabase: 'AVAILABLE' } });
    expect(p?.origem).toBe('integração nvidia');
    expect(p?.passos.length).toBeGreaterThan(2);
    expect(p?.prompt).toContain('CRITÉRIOS DE ACEITAÇÃO');
  });
  it('nenhum guia pede para colar segredos no chat', () => {
    const textos = REGISTO.flatMap((r) => (r.guia ? [r.guia.prompt, ...r.guia.passos] : []));
    for (const t of textos) expect(t).not.toMatch(/cole (aqui|no chat) a (chave|password|senha)/i);
  });
});
