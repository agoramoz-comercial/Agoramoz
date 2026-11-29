import { NextResponse } from 'next/server';
import { SITE } from '@/content/site';
import { serverEnv } from '@/lib/config/env';
import { dbAdmin } from '@/lib/db/client';
import { reuniao } from '@/lib/email/cta';
import { construirEnquadramento, nomeDoFicheiro } from '@/lib/email/enquadramento';
import { lerTokenDoPdf } from '@/lib/email/link-pdf';
import { gerarPdfEnquadramento } from '@/lib/email/pdf';
import { leadSchema } from '@/lib/forms/lead-schema';
import { log } from '@/lib/log/logger';

/**
 * «Descarregar o enquadramento (PDF)» — o mesmo PDF do e-mail, regenerado a
 * partir das respostas guardadas. O token é assinado e expira em 14 dias
 * (lib/email/link-pdf.ts). Nunca em cache partilhada, nunca indexado.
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
  const env = serverEnv();
  if (!env.ENQUADRAMENTO_LINK_SECRET) return erro(404);

  const lido = lerTokenDoPdf(env.ENQUADRAMENTO_LINK_SECRET, token);
  if (!lido.ok) return erro(lido.motivo === 'expirado' ? 410 : 404);

  const db = dbAdmin();
  if (!db) return erro(503);

  const { data, error } = await db
    .from('diagnostics')
    .select('responses(raw)')
    .eq('id', lido.diagnosticId)
    .maybeSingle();
  if (error) {
    log.error('enquadramento.pdf', { entityType: 'diagnostic', entityId: lido.diagnosticId, errorCode: error.code, outcome: 'failed' });
    return erro(503);
  }
  const raw = (data as { responses?: { raw?: unknown } | null } | null)?.responses?.raw;
  const input = leadSchema.safeParse(raw);
  if (!input.success) return erro(404);

  const doc = construirEnquadramento(input.data, input.data.idioma);
  const cta = reuniao(doc.t, {
    site: SITE.url,
    idioma: doc.idioma,
    calLink: env.CAL_LINK,
    nome: doc.nome,
    email: input.data.workEmail,
    responderPara: env.EMAIL_REPLY_TO,
  });
  const pdf = await gerarPdfEnquadramento(doc, new Date(), { ligacaoReuniao: cta.url, rotuloReuniao: cta.rotulo });
  log.info('enquadramento.pdf', { entityType: 'diagnostic', entityId: lido.diagnosticId, bytes: pdf.byteLength, outcome: 'served' });

  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      ...CABECALHOS,
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${nomeDoFicheiro(doc).replace(/[^\w.\-]/g, '_')}"`,
    },
  });
}
