import type { ReactNode } from 'react';
import type { Produto } from '@/content/loja/catalogo';
import { Check } from 'lucide-react';
import { LOJA } from '@/content/i18n/loja';
import { SITE } from '@/content/site';
import { t } from '@/lib/i18n/texto';
import { Fundo } from './Fundo';
import { GrelhaLoja } from './GrelhaLoja';

export function Loja({ idioma, trilho, aviso, produtos }: { idioma: 'pt' | 'en'; trilho: ReactNode; aviso?: string; produtos: readonly Produto[] }) {
  const base = idioma === 'en' ? '/en/loja' : '/loja';
  const whatsapp = `https://wa.me/${SITE.whatsapp.e164}`;
  return (
    <div className="relative isolate min-h-screen px-4 pb-24 pt-28 text-white sm:px-6">
      <Fundo />
      <div className="mx-auto max-w-6xl">
        <div className="[&_*]:!text-white/80">{trilho}</div>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/70">{t(LOJA.etiqueta, idioma)}</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">{t(LOJA.titulo, idioma)}</h1>
        <p className="mt-5 max-w-2xl text-lg text-white/85">{t(LOJA.lead, idioma)}</p>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {LOJA.provas.map((p) => (
            <li key={p.pt} className="flex items-center gap-2">
              <Check className="size-4 text-[#00BE64]" aria-hidden /> {t(p, idioma)}
            </li>
          ))}
        </ul>
        {aviso && (
          <p role="status" className="mt-6 max-w-2xl rounded-xl border border-white/25 bg-black/40 px-4 py-3 text-sm backdrop-blur">
            {aviso}
          </p>
        )}
      </div>
      <div className="mt-10">
        <GrelhaLoja idioma={idioma} base={base} whatsapp={whatsapp} produtos={produtos} />
      </div>
    </div>
  );
}
