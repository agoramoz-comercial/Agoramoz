import { NextResponse } from 'next/server';
import { SITE } from '@/content/site';
import { gerarDocumentoCivico, nomeDoDocumento, prepararDocumento } from '@/lib/civico/documento';
import { lerTokenDoDocumento, segredoDoCivico } from '@/lib/civico/link-documento';
import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';

/**
 * O link partilhável do documento do Cívico. O token é assinado e expira em
 * 14 dias (lib/civico/link-documento.ts); o PDF é regenerado a partir dele,
 * com o texto de lei relido do corpus e a resposta conferida outra vez.
 * Sem chave (`CIVICO_LINK_SECRET` ou derivada de `ENQUADRAMENTO_LINK_SECRET`), 404. Nunca em cache partilhada, nunca indexado.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CABECALHOS = {
  'cache-control': 'private, no-store',
  'x-robots-tag': 'noindex, nofollow',
  'referrer-policy': 'no-referrer',
};

function erro(status: number): NextResponse {
  return new NextResponse(null, { status, headers: CABECALHOS });
}

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let segredo: string | undefined;
  try {
    segredo = segredoDoCivico(serverEnv());
  } catch {
    return erro(503);
  }
  if (!segredo) return erro(404);

  const lido = lerTokenDoDocumento(segredo, token);
  if (!lido.ok) return erro(lido.motivo === 'expirado' ? 410 : 404);

  const p = prepararDocumento(lido.dados);
  if (!p.ok) {
    log.warn('civico.documento-link', { reason: p.motivo, outcome: 'rejected' });
    return erro(404);
  }
  const data = new Date(Date.now());
  const pdf = await gerarDocumentoCivico(p.doc, { data, site: SITE.url });
  log.info('civico.documento-link', { bytes: pdf.byteLength, outcome: 'served' });
  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      ...CABECALHOS,
      'content-type': 'application/pdf',
      // Aberto a partir de uma mensagem: mostra-se no browser.
      'content-disposition': `inline; filename="${nomeDoDocumento(data)}"`,
    },
  });
}
