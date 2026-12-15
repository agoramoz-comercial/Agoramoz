import { NextResponse } from 'next/server';
import { hashToken, tokenComForma } from '@/lib/loja/compra';
import { urlDeDownload } from '@/lib/loja/servidor';
import { clientKey, createMemoryRateLimiter, type RateLimiter } from '@/lib/http/rate-limit';

let limiter: RateLimiter | null = null;

/** `?t=<token>&f=<ficheiro>` → URL assinado de 60 s do Storage privado. */
export async function GET(request: Request) {
  limiter ??= createMemoryRateLimiter({ max: 20, windowMs: 60_000 });
  if (!limiter.check(await clientKey(request)).allowed) return new NextResponse('Demasiados pedidos', { status: 429 });
  const u = new URL(request.url);
  const t = u.searchParams.get('t') ?? '';
  const f = u.searchParams.get('f') ?? '';
  if (!tokenComForma(t) || !/^[a-z0-9-]+\.zip$/.test(f)) return new NextResponse('Ligação inválida', { status: 404 });
  const r = await urlDeDownload(hashToken(t), f);
  if (!r.ok || !('url' in r)) return new NextResponse('Ligação expirada ou inválida', { status: 410 });
  return NextResponse.redirect(r.url, 302);
}
