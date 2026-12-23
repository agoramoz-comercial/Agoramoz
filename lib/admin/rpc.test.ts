import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RPC } from './rpc';

const SQL = readFileSync('supabase/migrations/0006_admin_actions.sql', 'utf-8');
const SQL13 = readFileSync('supabase/migrations/0013_inqueritos.sql', 'utf-8');
const SQL15 = readFileSync('supabase/migrations/0015_news.sql', 'utf-8');
const SQL17 = readFileSync('supabase/migrations/0017_espaco_ceno.sql', 'utf-8');
const SQL18 = readFileSync('supabase/migrations/0018_gabinete.sql', 'utf-8');
const SQL19 = readFileSync('supabase/migrations/0019_crm_operacional.sql', 'utf-8');
const SQL20 = readFileSync('supabase/migrations/0020_propostas.sql', 'utf-8');
const SQL21 = readFileSync('supabase/migrations/0021_facturacao.sql', 'utf-8');
const SQL22 = readFileSync('supabase/migrations/0022_cursos.sql', 'utf-8');
const SQL23 = readFileSync('supabase/migrations/0023_news_pais_imagem_profunda.sql', 'utf-8');
const SQL24 = readFileSync('supabase/migrations/0024_agentes_accoes.sql', 'utf-8');
const SQL43 = readFileSync('supabase/migrations/0043_agentes_memoria.sql', 'utf-8');
const SQL44 = readFileSync('supabase/migrations/0044_diagnostico_completo.sql', 'utf-8');
const SQL46 = readFileSync('supabase/migrations/0046_omega.sql', 'utf-8');
const SQL47 = readFileSync('supabase/migrations/0047_reciclagem_diagnosticos.sql', 'utf-8');
const SQL48 = readFileSync('supabase/migrations/0048_reciclagem_crm.sql', 'utf-8');
const SQL49 = readFileSync('supabase/migrations/0049_gestao_conteudos.sql', 'utf-8');
const SQL50 = readFileSync('supabase/migrations/0050_gestao_loja_equipa.sql', 'utf-8');
/**
 * Onde as funções do mapa `RPC` podem estar declaradas. A 0019 vem primeiro:
 * redefine funções da 0006 (mesma assinatura, corpo novo) e é a versão que
 * vale — a pesquisa pega na primeira declaração que encontra.
 */
const ACCOES = `${SQL43}
${SQL24}
${SQL23}
${SQL19}
${SQL}
${SQL13}
${SQL15}
${SQL17}
${SQL18}
${SQL20}
${SQL21}
${SQL22}
${SQL44}
${SQL46}
${SQL47}
${SQL48}
${SQL49}
${SQL50}`;

/** Lê os parâmetros declarados na migração para cada função (numa ou em várias linhas). */
function parametrosDe(nome: string): string[] {
  const inicio = ACCOES.indexOf(`create or replace function public.${nome}(`);
  if (inicio === -1) return [];
  const abre = ACCOES.indexOf('(', inicio);
  const fecha = ACCOES.lastIndexOf(')', ACCOES.indexOf('returns', abre));
  return [...ACCOES.slice(abre, fecha).matchAll(/[(,]\s*(p_[a-z_]+)\s/g)].map((m) => m[1]!);
}

describe('contrato das funções do admin', () => {
  it.each(Object.entries(RPC))('%s declara exactamente os parâmetros esperados', (nome, params) => {
    const naMigracao = parametrosDe(nome);
    expect(naMigracao.length, `função ausente da migração: ${nome}`).toBeGreaterThan(0);
    expect([...params].sort()).toEqual([...naMigracao].sort());
  });

  it('toda a função de escrita verifica o papel', () => {
    // A guarda não pode faltar em nenhuma: sem ela, qualquer pessoa
    // autenticada executaria a função, porque o `grant` é a `authenticated`.
    for (const nome of Object.keys(RPC)) {
      const inicio = ACCOES.indexOf(`create or replace function public.${nome}(`);
      const fim = ACCOES.indexOf('$$;', inicio);
      const corpo = ACCOES.slice(inicio, fim);
      // `exigir_modulo` (0017) chama `exigir_papel` e exige ainda o módulo.
      expect(corpo, `sem verificação de papel: ${nome}`).toMatch(/exigir_papel|exigir_modulo\('(energia|direcao)'\)/);
    }
  });

  it('toda a função de escrita corre com search_path fixo e é só para autenticados', () => {
    for (const nome of Object.keys(RPC)) {
      const inicio = ACCOES.indexOf(`create or replace function public.${nome}(`);
      const cabecalho = ACCOES.slice(inicio, ACCOES.indexOf('as $$', inicio));
      expect(cabecalho, nome).toContain('security definer');
      // 0018 em diante põe pg_catalog primeiro (now(), array_* não se deixam sombrear em public).
      expect(cabecalho, nome).toMatch(/set search_path = (public, pg_catalog|pg_catalog, public)/);
    }
    for (const fonte of [SQL13, SQL15, SQL17, SQL18, SQL20, SQL21, SQL22]) {
      for (const nome of Object.keys(RPC).filter((n) => fonte.includes(`function public.${n}(`))) {
        expect(fonte, nome).toMatch(
          new RegExp(`revoke all on function public\\.${nome}\\([^)]*\\) from public, anon;`),
        );
        expect(fonte, nome).toMatch(
          new RegExp(`grant execute on function public\\.${nome}\\([^)]*\\) to authenticated;`),
        );
      }
    }
  });

  it('toda a função corre com search_path fixo', () => {
    // Sem isto, quem possa criar objectos antepõe um esquema seu e sequestra a
    // resolução de nomes dentro de uma função privilegiada.
    const definers = [...SQL.matchAll(/create or replace function public\.([a-z_]+)\(/g)].map(
      (m) => m[1]!,
    );
    for (const nome of definers) {
      const inicio = SQL.indexOf(`create or replace function public.${nome}(`);
      const cabecalho = SQL.slice(inicio, SQL.indexOf('as $$', inicio));
      expect(cabecalho, nome).toContain('security definer');
      expect(cabecalho, nome).toContain('set search_path = public, pg_catalog');
    }
  });

  it('as políticas de escrita directa são removidas', () => {
    for (const politica of [
      'diagnostics_update',
      'deals_update',
      'activities_insert',
      'profiles_admin_write',
    ]) {
      expect(SQL).toContain(`drop policy if exists ${politica}`);
    }
  });
});

describe('endurecimento de 0007', () => {
  const SQL7 = readFileSync('supabase/migrations/0007_endurecer_funcoes.sql', 'utf-8');

  it('fixa o search_path das funções de gatilho', () => {
    // A regra escrita em 0001 — «search_path fixo em todas as funções» — não
    // tinha sido aplicada a estas. Uma regra que vale para metade dos casos
    // não é uma regra.
    for (const f of [
      'set_updated_at',
      'deny_mutation',
      'bloquear_versao_publicada',
      'bloquear_resposta_crua',
      'validar_transicao_diagnostico',
    ]) {
      expect(SQL7).toContain(`alter function public.${f}() set search_path = public, pg_catalog`);
    }
  });

  it('retira ao visitante anónimo as funções de autorização', () => {
    // `current_role_of` com EXECUTE para `anon` deixava sondar, identificador
    // a identificador, quem é da equipa e com que papel.
    expect(SQL7).toContain('revoke all on function public.current_role_of(uuid) from public, anon');
    expect(SQL7).toContain('revoke all on function public.is_staff() from public, anon');
    expect(SQL7).toContain('revoke all on function public.is_admin() from public, anon');
  });

  it('mantém as funções de autorização para quem está autenticado', () => {
    // Sem EXECUTE, as políticas de RLS que as chamam falhavam em vez de avaliar.
    for (const f of ['current_role_of(uuid)', 'is_staff()', 'is_admin()']) {
      expect(SQL7).toContain(`grant execute on function public.${f} to authenticated`);
    }
  });
});
