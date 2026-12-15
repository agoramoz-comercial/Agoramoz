import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronLeft, MessageCircle, Plus } from 'lucide-react';
import { ofertaActiva, precoUsd, type Produto } from '@/content/loja/catalogo';
import { caminhoPagos } from '@/lib/loja/rotas';
import { LOJA } from '@/content/i18n/loja';
import { SITE } from '@/content/site';
import { t } from '@/lib/i18n/texto';
import type { Texto } from '@/content/types';
import { Fundo } from './Fundo';
import { FormCompra } from './FormCompra';
import { Visual } from './Visual';

function Acordeao({ titulo, children, aberto = false }: { titulo: string; children: ReactNode; aberto?: boolean }) {
  return (
    <details open={aberto} className="group border-b border-white/20 py-3">
      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">
        {titulo}
        <Plus className="size-4 transition-transform group-open:rotate-45" aria-hidden />
      </summary>
      <div className="pt-2 text-sm text-white/85">{children}</div>
    </details>
  );
}

function Lista({ itens, idioma }: { itens: readonly Texto[]; idioma: 'pt' | 'en' }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {itens.map((i) => (
        <li key={i.pt}>{t(i, idioma)}</li>
      ))}
    </ul>
  );
}

/** Página do produto (referência: painel dividido, detalhe à direita, botão amarelo). */
export function PaginaProduto({
  p,
  idioma,
  disponivel,
  cancelado,
  trilho,
}: {
  p: Produto;
  idioma: 'pt' | 'en';
  disponivel: boolean;
  cancelado: boolean;
  trilho: ReactNode;
}) {
  const loja = caminhoPagos(idioma);
  const oferta = ofertaActiva(p) && p.precoNormalCents ? p.precoNormalCents : null;
  const preco = precoUsd(p.precoCents);
  const whatsapp = `https://wa.me/${SITE.whatsapp.e164}?text=${encodeURIComponent(
    idioma === 'en' ? `Hello, I would like to buy ${p.nome}.` : `Olá, quero comprar ${p.nome}.`,
  )}`;
  return (
    <div className="relative isolate min-h-screen px-4 pb-24 pt-28 text-white sm:px-6">
      <Fundo />
      <div className="mx-auto max-w-6xl [&_*]:!text-white/80">{trilho}</div>
      <article className="mx-auto grid max-w-6xl overflow-hidden rounded-[28px] border border-white/25 shadow-2xl lg:grid-cols-[1fr_1.05fr]">
        <div className="relative flex min-h-[320px] flex-col bg-[#d9d6d0] p-6 text-[#0b0b0c]">
          <div className="mx-auto w-full max-w-md flex-1">
            <Visual p={p} grande />
          </div>
          <p className="mt-2 inline-flex w-fit rounded-full bg-black/10 px-4 py-2 text-sm font-medium">{t(p.linha, idioma)}</p>
        </div>
        <div className="bg-[rgba(110,104,96,0.55)] p-6 backdrop-blur-2xl sm:p-8">
          <Link href={loja} aria-label={t(LOJA.voltar, idioma)} className="grid size-10 place-items-center rounded-full bg-white/20 hover:bg-white/30">
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">{p.nome}</h1>
          <p className="mt-1 text-white/75">{t(p.linha, idioma)}</p>
          <p className="mt-4 text-lg font-medium">{t(p.resultado, idioma)}</p>
          <p className="mt-3 text-sm leading-relaxed text-white/85">{t(p.descricao, idioma)}</p>
          <div className="mt-5 border-t border-white/20">
            <Acordeao titulo={t(LOJA.recebe, idioma)} aberto>
              <Lista itens={p.recebe} idioma={idioma} />
            </Acordeao>
            <Acordeao titulo={t(LOJA.bonus, idioma)}>
              <Lista itens={p.bonus} idioma={idioma} />
            </Acordeao>
            <Acordeao titulo={t(LOJA.garantia, idioma)}>{t(p.garantia, idioma)}</Acordeao>
            <Acordeao titulo={t(LOJA.entrega, idioma)}>{t(p.entrega, idioma)}</Acordeao>
            <Acordeao titulo={t(LOJA.requisitos, idioma)}>{t(p.requisitos, idioma)}</Acordeao>
          </div>
          {p.urgencia && (!p.ofertaAte || oferta) && (
            <p className="mt-5 rounded-xl border border-[#FFD21F]/60 bg-black/30 px-4 py-3 text-sm">
              <span className="font-semibold text-[#FFD21F]">{t(LOJA.urgencia, idioma)}</span> {t(p.urgencia, idioma)}
            </p>
          )}
          <div className="mt-6">
            {oferta && (
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-white/70">{t(LOJA.precoNormal, idioma)}</span>
                <s className="text-white/70">{precoUsd(oferta)}</s>
                <span className="rounded-full bg-[#FFD21F] px-2.5 py-0.5 text-xs font-bold text-[#0b0b0c]">
                  −{Math.round((1 - p.precoCents / oferta) * 100)}%
                </span>
              </p>
            )}
            <p className="mt-1 text-3xl font-semibold">
              {preco} <span className="text-base font-normal text-white/70">{t(LOJA.porPeca, idioma)}</span>
            </p>
          </div>
          {cancelado && (
            <p role="status" className="mt-3 rounded-xl bg-black/30 px-4 py-2 text-sm">
              {t(LOJA.cancelado, idioma)}
            </p>
          )}
          <div className="mt-5">
            {disponivel ? (
              <FormCompra produtoId={p.id} idioma={idioma} preco={preco} />
            ) : (
              <div className="grid gap-3">
                <p className="text-sm text-white/85">{t(LOJA.indisponivel, idioma)}</p>
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#FFD21F] px-6 font-semibold text-[#0b0b0c] hover:bg-[#ffdb4d]"
                >
                  <MessageCircle className="size-4" aria-hidden /> {t(LOJA.reservar, idioma)}
                </a>
              </div>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
