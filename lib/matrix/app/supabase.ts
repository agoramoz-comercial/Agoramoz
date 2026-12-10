import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { serverEnv } from '@/lib/config/env';
import type { Idioma } from '@/content/types';

/**
 * MATRIX-13 — Sessão das contas públicas do Made In Mindset.
 *
 * Mesmo padrão do admin (lib/auth/client.ts): chave anónima só no servidor,
 * sujeita a RLS, cookies httpOnly, nenhuma chave no browser. Sem o `fetch` que
 * decifra o CRM: estas páginas não tocam em dados comerciais.
 */
export async function clienteMatrix(): Promise<SupabaseClient> {
  const env = serverEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) throw new Error('Made In Mindset exige SUPABASE_URL e SUPABASE_ANON_KEY.');
  const store = await cookies();
  return createServerClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) store.set(name, value, options);
        } catch {
          /* Server Component: a renovação acontece no middleware (MATRIX-15). */
        }
      },
    },
  });
}

/** As contas estão abertas? Exige a flag e a configuração completa. */
export function contasLigadas(): boolean {
  const env = serverEnv();
  return env.MATRIX_CONTAS === 'on' && Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY && env.SUPABASE_SERVICE_ROLE_KEY);
}

export interface Pessoa {
  readonly id: string;
  readonly email: string;
  readonly nome: string;
  readonly idioma: Idioma;
  readonly fuso: string;
}

export function pessoaDe(user: User): Pessoa {
  const m = (user.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: user.id,
    email: user.email ?? '',
    nome: typeof m.nome === 'string' && m.nome.trim() ? m.nome.trim() : (user.email ?? '').split('@')[0] ?? '',
    idioma: m.idioma === 'en' ? 'en' : 'pt',
    fuso: typeof m.fuso === 'string' ? m.fuso : 'Africa/Maputo',
  };
}

/** Quem está autenticado (validado no servidor de autenticação), ou `null`. */
export async function pessoaActual(): Promise<{ pessoa: Pessoa; supabase: SupabaseClient } | null> {
  if (!contasLigadas()) return null;
  const supabase = await clienteMatrix();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { pessoa: pessoaDe(data.user), supabase };
}

/** O idioma das páginas sem sessão: o cookie `idioma` do site (MATRIX-11). */
export async function idiomaDoVisitante(): Promise<Idioma> {
  const store = await cookies();
  return store.get('idioma')?.value === 'en' ? 'en' : 'pt';
}
