import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { recusaN8n } from '@/lib/orquestra/n8n-auth';

export const runtime = 'nodejs';

const corpo = z.object({
  id: z.string().uuid(),
  ok: z.boolean(),
  urn: z.string().max(200).optional(),
  erro: z.string().max(500).optional(),
});

/** LNK-04 — O n8n diz aqui se a publicação saiu. Só mexe em posts aprovados. */
export async function POST(req: Request) {
  const recusa = recusaN8n(req);
  if (recusa) return recusa;
  const r = corpo.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ erro: 'pedido inválido' }, { status: 400 });
  const sb = dbAdmin();
  if (!sb) return NextResponse.json({ erro: 'base indisponível' }, { status: 503 });
  const agora = new Date().toISOString();
  const mudanca = r.data.ok
    ? { estado: 'publicado', publicado_em: agora, linkedin_urn: r.data.urn ?? null, erro: null, actualizado_em: agora }
    : { estado: 'falhou', erro: r.data.erro ?? 'Erro desconhecido no LinkedIn.', actualizado_em: agora };
  const { data, error } = await sb.from('linkedin_posts').update(mudanca).eq('id', r.data.id).eq('estado', 'aprovado').select('id');
  if (error) return NextResponse.json({ erro: 'escrita falhou' }, { status: 503 });
  if (!data?.length) return NextResponse.json({ erro: 'post não está aprovado' }, { status: 409 });
  await sb
    .from('audit_log')
    .insert({ actor_type: 'system', action: r.data.ok ? 'linkedin.publicado' : 'linkedin.falhou', entity_type: 'linkedin_post', entity_id: r.data.id });
  log.info('linkedin.resultado', { outcome: r.data.ok ? 'accepted' : 'failed', reason: 'n8n' });
  return NextResponse.json({ ok: true });
}
