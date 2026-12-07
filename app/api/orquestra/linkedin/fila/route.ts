import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbAdmin } from '@/lib/db/client';
import { recusaN8n } from '@/lib/orquestra/n8n-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * LNK-03 — O n8n pergunta aqui o próximo post APROVADO de um perfil
 * (`?perfil=empresa` ou `?autor=<uuid>` para um perfil pessoal) cuja hora já
 * passou. Devolve no máximo um: cada fluxo publica um de cada vez e responde
 * em /resultado. Rascunhos nunca saem por aqui.
 */
export async function GET(req: Request) {
  const recusa = recusaN8n(req);
  if (recusa) return recusa;
  const u = new URL(req.url);
  const autor = u.searchParams.get('autor');
  const empresa = u.searchParams.get('perfil') === 'empresa';
  if (!empresa && !z.string().uuid().safeParse(autor).success) return NextResponse.json({ erro: 'perfil inválido' }, { status: 400 });
  const sb = dbAdmin();
  if (!sb) return NextResponse.json({ erro: 'base indisponível' }, { status: 503 });
  let q = sb
    .from('linkedin_posts')
    .select('id, texto, perfil, agendado_para')
    .eq('estado', 'aprovado')
    .or(`agendado_para.is.null,agendado_para.lte.${new Date().toISOString()}`)
    .order('agendado_para', { ascending: true, nullsFirst: true })
    .limit(1);
  q = empresa ? q.eq('perfil', 'empresa') : q.eq('perfil', 'pessoal').eq('autor_id', autor!);
  const { data, error } = await q;
  if (error) return NextResponse.json({ erro: 'leitura falhou' }, { status: 503 });
  return NextResponse.json({ posts: data ?? [] });
}
