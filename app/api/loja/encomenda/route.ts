import { NextResponse } from 'next/server';
import { pedidoCompraSchema } from '@/lib/loja/compra';
import { iniciarCompra } from '@/lib/loja/servidor';
import { clientKey, createMemoryRateLimiter, type RateLimiter } from '@/lib/http/rate-limit';

/**
 * Cria a encomenda e a ordem PayPal. Recebe só o produto e os dados do
 * comprador; o preço é lido do catálogo no servidor.
 */
let limiter: RateLimiter | null = null;
const MAX_BYTES = 4_096;

export async function POST(request: Request) {
  limiter ??= createMemoryRateLimiter({ max: 5, windowMs: 60_000 });
  if (!limiter.check(await clientKey(request)).allowed) return NextResponse.json({ erro: 'limite' }, { status: 429 });

  const raw = await request.text().catch(() => '');
  if (!raw || raw.length > MAX_BYTES) return NextResponse.json({ erro: 'pedido' }, { status: 400 });
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ erro: 'pedido' }, { status: 400 });
  }
  const pedido = pedidoCompraSchema.safeParse(json);
  if (!pedido.success) return NextResponse.json({ erro: 'dados' }, { status: 422 });

  const r = await iniciarCompra(pedido.data);
  if (!r.ok) return NextResponse.json({ erro: r.motivo }, { status: r.motivo === 'produto' ? 404 : r.motivo === 'indisponivel' ? 503 : 502 });
  return NextResponse.json({ aprovar: r.aprovar });
}
