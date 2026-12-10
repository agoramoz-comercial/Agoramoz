import { NextResponse, type NextRequest } from 'next/server';
import { dbAdmin } from '@/lib/db/client';
import { assinaturaValida } from '@/lib/matrix/app/lembretes';
import { chaveCancelar, desligarLembrete } from '@/lib/matrix/app/lembretes-servidor';

/**
 * MATRIX-26 — Cancelamento num clique (RFC 8058): o cliente de e-mail faz POST
 * ao URL do cabeçalho List-Unsubscribe. Só POST: um GET (um antivírus a abrir
 * links) não desliga nada.
 */
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const uid = q.get('u') ?? '';
  const tipo = q.get('t') ?? '';
  const chave = chaveCancelar();
  const db = dbAdmin();
  if (!chave || !db || !assinaturaValida(chave, uid, tipo, q.get('s') ?? '')) {
    return NextResponse.json({ erro: 'ligação inválida' }, { status: 400 });
  }
  const ok = await desligarLembrete(db, uid, tipo);
  return NextResponse.json({ ok }, { status: ok ? 200 : 503 });
}
