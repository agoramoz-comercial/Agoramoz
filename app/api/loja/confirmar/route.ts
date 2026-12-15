import { NextResponse } from 'next/server';
import { confirmarCompra } from '@/lib/loja/servidor';
import { caminhoPagos } from '@/lib/loja/rotas';
import { SITE_URL } from '@/lib/seo/site';

/**
 * Volta do PayPal (`?token=<ordem>`). O servidor captura, confere e regista;
 * o comprador segue para a página de agradecimento com a ligação de download.
 */
export async function GET(request: Request) {
  const ordem = new URL(request.url).searchParams.get('token') ?? '';
  if (!/^[A-Z0-9]{5,64}$/.test(ordem)) return NextResponse.redirect(`${SITE_URL}${caminhoPagos('pt')}?erro=pagamento`, 303);

  const r = await confirmarCompra(ordem);
  if (!r.ok) return NextResponse.redirect(`${SITE_URL}${caminhoPagos('pt')}?erro=pagamento`, 303);
  const base = `${SITE_URL}${caminhoPagos(r.idioma, 'obrigado')}`;
  const q = new URLSearchParams({ p: r.produto });
  if (r.token) q.set('t', r.token);
  return NextResponse.redirect(`${base}?${q}`, 303);
}
