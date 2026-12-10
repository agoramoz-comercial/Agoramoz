import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { serverEnv } from '@/lib/config/env';
import { dbAdmin } from '@/lib/db/client';
import { correrLembretes } from '@/lib/matrix/app/lembretes-servidor';
import { contasLigadas } from '@/lib/matrix/app/supabase';

/**
 * MATRIX-25 — Cron diário (vercel.json) que envia os lembretes do Made In
 * Mindset a quem os ligou. Só a Vercel Cron, com `Authorization: Bearer
 * $CRON_SECRET`, o pode chamar. Sem segredo configurado, não corre.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function autorizado(req: NextRequest, segredo: string | undefined): boolean {
  if (!segredo) return false;
  const dado = Buffer.from(req.headers.get('authorization') ?? '');
  const esperado = Buffer.from(`Bearer ${segredo}`);
  return dado.length === esperado.length && timingSafeEqual(dado, esperado);
}

export async function GET(req: NextRequest) {
  if (!autorizado(req, serverEnv().CRON_SECRET)) return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });
  const db = dbAdmin();
  if (!contasLigadas() || !db) return NextResponse.json({ estado: 'desligado' });
  return NextResponse.json(await correrLembretes(db));
}
