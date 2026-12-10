import { NextResponse } from 'next/server';
import { pessoaActual } from '@/lib/matrix/app/supabase';

/**
 * MATRIX-21 — Exportação dos dados da pessoa (portabilidade). Só leitura, com a
 * sessão dela: a RLS garante que o ficheiro só tem o que é seu.
 */
export async function GET() {
  const actual = await pessoaActual();
  if (!actual) return NextResponse.json({ erro: 'sem sessão' }, { status: 401 });
  const { supabase, pessoa } = actual;
  const tabelas = [
    'matrix_objetivos',
    'matrix_tarefas',
    'matrix_habitos',
    'matrix_habitos_registos',
    'matrix_avaliacoes',
    'matrix_revisoes',
    'matrix_preferencias',
    'matrix_contas_fin',
    'matrix_movimentos',
    'matrix_orcamentos',
    'matrix_metas_fin',
    'matrix_materiais',
    'matrix_sessoes_estudo',
    'matrix_cartoes',
    'matrix_espiritual',
    'matrix_diario_espiritual',
  ] as const;
  const resultados = await Promise.all(tabelas.map((t) => supabase.from(t).select('*').limit(50_000)));
  if (resultados.some((r) => r.error)) return NextResponse.json({ erro: 'falhou' }, { status: 503 });
  const corpo = {
    produto: 'Made In Mindset',
    exportado_em: new Date().toISOString(),
    conta: { email: pessoa.email, nome: pessoa.nome, idioma: pessoa.idioma, fuso: pessoa.fuso },
    ...Object.fromEntries(tabelas.map((t, i) => [t.replace('matrix_', ''), resultados[i]!.data])),
  };
  return new NextResponse(JSON.stringify(corpo, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="made-in-mindset-${new Date().toISOString().slice(0, 10)}.json"`,
      'cache-control': 'private, no-store',
    },
  });
}
