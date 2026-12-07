import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { serverEnv } from '@/lib/config/env';

/**
 * ORQ-AUTH-01 — A porta do n8n. Todas as rotas /api/orquestra/* exigem o
 * cabeçalho `x-agoramoz-n8n` igual a `N8N_WEBHOOK_SECRET` (comparação em tempo
 * constante). Sem o segredo configurado, as rotas não existem (404).
 */
export function recusaN8n(req: Request): NextResponse | null {
  const esperado = serverEnv().N8N_WEBHOOK_SECRET;
  if (!esperado) return new NextResponse(null, { status: 404 });
  const recebido = req.headers.get('x-agoramoz-n8n');
  if (!recebido) return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });
  return null;
}
