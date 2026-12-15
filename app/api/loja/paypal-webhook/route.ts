import { NextResponse } from 'next/server';
import { serverEnv } from '@/lib/config/env';
import { webhookValido } from '@/lib/loja/paypal';
import { configPaypal, tratarEventoWebhook } from '@/lib/loja/servidor';
import { log } from '@/lib/log/logger';

/** Eventos do PayPal. Sem assinatura válida, nada acontece. */
export async function POST(request: Request) {
  const env = serverEnv();
  const paypal = configPaypal();
  if (!paypal || !env.PAYPAL_WEBHOOK_ID) return NextResponse.json({ ok: false }, { status: 503 });

  const raw = await request.text().catch(() => '');
  if (!raw || raw.length > 64_000) return NextResponse.json({ ok: false }, { status: 400 });
  let evento: { event_type?: string; resource?: Record<string, unknown> };
  try {
    evento = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!(await webhookValido(paypal, env.PAYPAL_WEBHOOK_ID, request.headers, evento))) {
    log.warn('loja.webhook', { reason: 'assinatura', outcome: 'rejected' });
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  await tratarEventoWebhook(evento);
  return NextResponse.json({ ok: true });
}
