'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Grid2x2, Info, MessageCircle, Package, Wrench } from 'lucide-react';
import { CATEGORIAS, precoUsd, type Produto, type TipoProduto } from '@/content/loja/catalogo';
import { LOJA } from '@/content/i18n/loja';
import { t } from '@/lib/i18n/texto';
import { cn } from '@/lib/utils/cn';
import { Visual } from './Visual';

type Filtro = 'todas' | TipoProduto;

/** Grelha do catálogo em painel de vidro fosco (referência «Get inspired»). */
export function GrelhaLoja({ idioma, base, whatsapp, produtos }: { idioma: 'pt' | 'en'; base: string; whatsapp: string; produtos: readonly Produto[] }) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const lista = produtos.filter((p) => filtro === 'todas' || p.tipo === filtro);
  const lateral: { icone: typeof Grid2x2; rotulo: string; f?: Filtro; href?: string }[] = [
    { icone: Grid2x2, rotulo: t(LOJA.navCatalogo, idioma), f: 'todas' },
    { icone: Package, rotulo: t(LOJA.navPacotes, idioma), f: 'pacote' },
    { icone: Wrench, rotulo: t(LOJA.navServicos, idioma), f: 'servico' },
    { icone: MessageCircle, rotulo: t(LOJA.navAjuda, idioma), href: whatsapp },
  ];

  return (
    <div className="relative mx-auto flex max-w-6xl gap-4">
      <nav
        aria-label={t(LOJA.navCatalogo, idioma)}
        className="sticky top-24 hidden h-fit flex-col gap-2 rounded-full border border-white/25 bg-white/15 p-2 backdrop-blur-xl md:flex"
      >
        {lateral.map(({ icone: Icone, rotulo, f, href }) =>
          href ? (
            <a
              key={rotulo}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={rotulo}
              title={rotulo}
              className="grid size-10 place-items-center rounded-full text-white/85 hover:bg-white/20"
            >
              <Icone className="size-[18px]" aria-hidden />
            </a>
          ) : (
            <button
              key={rotulo}
              type="button"
              aria-label={rotulo}
              title={rotulo}
              aria-pressed={filtro === f}
              onClick={() => setFiltro(f!)}
              className={cn('grid size-10 place-items-center rounded-full text-white/85 hover:bg-white/20', filtro === f && 'bg-white/25 text-white')}
            >
              <Icone className="size-[18px]" aria-hidden />
            </button>
          ),
        )}
      </nav>

      <section className="min-w-0 flex-1 rounded-[28px] border border-white/25 bg-[rgba(120,112,100,0.38)] p-5 text-white shadow-2xl backdrop-blur-2xl sm:p-8">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t(LOJA.inspirar, idioma)}</h2>
        <div role="group" aria-label={t(LOJA.navCatalogo, idioma)} className="mt-4 flex flex-wrap gap-2">
          {CATEGORIAS.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={filtro === c.id}
              onClick={() => setFiltro(c.id)}
              className={cn(
                'min-h-9 rounded-full px-4 text-sm font-medium transition-colors',
                filtro === c.id ? 'bg-white text-[#0b0b0c]' : 'bg-white/20 text-white hover:bg-white/30',
              )}
            >
              {t(c.nome, idioma)}
            </button>
          ))}
        </div>

        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((p) => (
            <li key={p.id}>
              <Link
                href={`${base}/${p.id}`}
                className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                <div className="aspect-[5/4] overflow-hidden rounded-2xl bg-[#e6e4df] transition-transform group-hover:scale-[1.015]">
                  <Visual p={p} />
                </div>
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-lg font-semibold">{p.nome}</p>
                    <p className="text-sm text-white/75">{t(p.linha, idioma)}</p>
                  </div>
                  <span className="mt-1 shrink-0 rounded-full bg-white/20 px-3 py-1 text-xs font-medium">{t(LOJA.ver, idioma)}</span>
                </div>
                <p className="mt-2 text-[0.95rem]">
                  <span className="font-semibold">{precoUsd(p.precoCents)}</span> <span className="text-white/70">{t(LOJA.porPeca, idioma)}</span>
                </p>
                <p className="mt-1 line-clamp-2 text-sm text-white/80">{t(p.resultado, idioma)}</p>
              </Link>
            </li>
          ))}
        </ul>
        {produtos.some((p) => !p.precoConfirmado) && (
          <p className="mt-6 flex items-center gap-2 text-xs text-white/70">
            <Info className="size-3.5" aria-hidden /> {t(LOJA.proposta, idioma)}
          </p>
        )}
      </section>
    </div>
  );
}
