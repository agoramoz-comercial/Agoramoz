/**
 * MATRIX-60 — Manifesto do Made In Mindset como aplicação instalável (PWA).
 * Âmbito /matrix/: abre no painel e não mistura com a consola do site.
 */
export const dynamic = 'force-static';

export function GET(): Response {
  const manifesto = {
    id: '/matrix/app',
    name: 'Made In Mindset',
    short_name: 'Mindset',
    description: 'Objetivos, hábitos, dinheiro e estudo num só sítio. / Goals, habits, money and learning in one place.',
    lang: 'pt-PT',
    start_url: '/matrix/app',
    scope: '/matrix/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#0A0A0B',
    shortcuts: [
      { name: 'Hoje', short_name: 'Hoje', url: '/matrix/app' },
      { name: 'Dinheiro', short_name: 'Dinheiro', url: '/matrix/app/dinheiro' },
      { name: 'Aprender', short_name: 'Aprender', url: '/matrix/app/aprender' },
      { name: 'Coach', short_name: 'Coach', url: '/matrix/app/coach' },
    ],
    icons: [
      { src: '/brand/logo-preto-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/logo-preto-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
  return new Response(JSON.stringify(manifesto), {
    headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
