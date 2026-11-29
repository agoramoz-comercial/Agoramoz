import { chromium } from '@playwright/test';


import AxeBuilder from '@axe-core/playwright';
const B = 'http://127.0.0.1:3126', S = process.argv[2];
const rotas = ['/qa/crm', '/qa/agentes', '/qa/inqueritos', '/qa/painel'];
const b = await chromium.launch();
for (const w of [390, 1440]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', ...(w === 390 ? { hasTouch: true, isMobile: true } : {}) });
  const p = await ctx.newPage();
  for (const r of rotas) {
    await p.goto(B + r, { waitUntil: 'load' });
    await p.waitForTimeout(800);
    const a = await new AxeBuilder({ page: p }).analyze();
    const v = a.violations.filter((x) => !(x.id === 'region' && x.nodes.every((n) => n.html.includes('role="note"'))));
    const sx = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    console.log(w, r, 'violações', v.map((x) => `${x.id}(${x.nodes.length})`).join(',') || '0', sx ? 'SCROLL-X' : '');
    await p.screenshot({ path: `${S}/painel-vidro/${r.replaceAll('/', '_').slice(1)}-${w}.png`, fullPage: false });
  }
  await ctx.close();
}
await b.close();
