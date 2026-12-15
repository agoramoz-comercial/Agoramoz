import { Download } from 'lucide-react';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Fundo } from '@/components/loja/Fundo';
import { LOJA } from '@/content/i18n/loja';
import { hashToken, tokenComForma } from '@/lib/loja/compra';
import { urlDeDownload } from '@/lib/loja/servidor';
import { buildMetadata } from '@/lib/seo/site';

export const metadata = buildMetadata({ title: 'Download', description: 'Download privado.', path: '/loja/descarregar', noindex: true });

/** Lista os ficheiros da compra; cada botão pede um URL assinado de 60 s. */
export default async function DescarregarPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = tokenComForma(token) ? await urlDeDownload(hashToken(token), null) : ({ ok: false } as const);
  return (
    <div className="relative isolate min-h-screen px-4 pb-24 pt-28 text-white sm:px-6">
      <Fundo />
      <div className="mx-auto max-w-2xl [&_*]:!text-white/80">
        <Breadcrumbs
          items={[
            { name: 'Início', path: '/' },
            { name: 'Skills Store', path: '/loja' },
            { name: 'Download', path: '/loja/descarregar' },
          ]}
          className="mb-6"
        />
      </div>
      <section className="mx-auto max-w-2xl rounded-[28px] border border-white/25 bg-[rgba(110,104,96,0.55)] p-8 backdrop-blur-2xl">
        {r.ok && 'lista' in r ? (
          <>
            <h1 className="text-3xl font-semibold tracking-tight">{r.produto.nome}</h1>
            <ul className="mt-6 grid gap-3">
              {r.lista.map((f) => (
                <li key={f.path}>
                  <a
                    href={`/api/loja/descarregar?t=${token}&f=${encodeURIComponent(f.path)}`}
                    rel="nofollow"
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#FFD21F] px-6 font-semibold text-[#0b0b0c]"
                  >
                    <Download className="size-4" aria-hidden /> {f.nome}
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">{LOJA.ligacaoInvalida.pt}</h1>
            <p className="mt-2 text-white/80">{LOJA.ligacaoInvalida.en}</p>
          </>
        )}
      </section>
    </div>
  );
}
