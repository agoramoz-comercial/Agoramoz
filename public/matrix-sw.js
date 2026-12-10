/*
 * MATRIX-63 — Service worker do Made In Mindset (âmbito /matrix/).
 *
 * Regra de privacidade: as páginas da conta NUNCA vão para a cache (são dados
 * pessoais e o aparelho pode ser partilhado). Guardamos só:
 *  - a página /matrix/offline, mostrada quando não há rede;
 *  - os ficheiros estáticos com hash (/_next/static/…), que nunca mudam.
 */
const VERSAO = 'mindset-v1';
const OFFLINE = '/matrix/offline';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.add(new Request(OFFLINE, { cache: 'reload' }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('mindset-') && k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: sempre da rede; sem rede, a página offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match(OFFLINE).then((r) => r || Response.error())));
    return;
  }

  // Estáticos com hash: da cache, ou da rede e guardados.
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(
      caches.match(req).then(
        (r) =>
          r ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copia = res.clone();
              caches.open(VERSAO).then((c) => c.put(req, copia));
            }
            return res;
          }),
      ),
    );
  }
});
