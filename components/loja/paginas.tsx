import type React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, Download } from 'lucide-react';
import { CATALOGO, type Produto } from '@/content/loja/catalogo';
import { LOJA } from '@/content/i18n/loja';
import { t } from '@/lib/i18n/texto';
import { ligacao } from '@/lib/i18n/rotas';
import { buildMetadata } from '@/lib/seo/site';
import { compraDisponivel } from '@/lib/loja/servidor';
import { caminhoPagos } from '@/lib/loja/rotas';
import { produtoConhecido, produtoEmVigor, produtosEmVigor } from '@/lib/loja/produtos';
import { Fundo } from './Fundo';
import { DiagnosticosPagos } from './DiagnosticosPagos';
import { PaginaProduto } from './PaginaProduto';

type Idioma = 'pt' | 'en';
type Procura = Promise<Record<string, string | string[] | undefined>>;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function metadataLoja(idioma: Idioma): Metadata {
  return buildMetadata({ title: t(LOJA.metaTitulo, idioma), description: t(LOJA.metaDescricao, idioma), path: caminhoPagos(idioma) });
}

export async function PaginaLoja({ idioma, searchParams, trilho }: { idioma: Idioma; searchParams: Procura; trilho: React.ReactNode }) {
  const q = await searchParams;
  const produtos = await produtosEmVigor();
  return <DiagnosticosPagos idioma={idioma} produtos={produtos} aviso={um(q.erro) === 'pagamento'} trilho={trilho} />;
}

export const paramsProdutos = () => CATALOGO.map((p) => ({ produto: p.id }));

export async function metadataProduto(idioma: Idioma, params: Promise<{ produto: string }>): Promise<Metadata> {
  const p = await produtoEmVigor((await params).produto);
  if (!p) return {};
  return buildMetadata({ title: `${p.nome} — ${t(LOJA.trilho, idioma)}`, description: t(p.resultado, idioma), path: caminhoPagos(idioma, p.id) });
}

export async function PaginaDoProduto({
  idioma,
  params,
  searchParams,
  trilho,
}: {
  idioma: Idioma;
  params: Promise<{ produto: string }>;
  searchParams: Procura;
  trilho: (nome: string, id: string) => React.ReactNode;
}) {
  const p: Produto | undefined = await produtoEmVigor((await params).produto);
  if (!p) notFound();
  const q = await searchParams;
  return <PaginaProduto p={p} idioma={idioma} disponivel={compraDisponivel(p)} cancelado={um(q.cancelado) === '1'} trilho={trilho(p.nome, p.id)} />;
}

/** Agradecimento. O token chega na URL só na primeira volta do PayPal. */
export async function PaginaObrigado({ idioma, searchParams, trilho }: { idioma: Idioma; searchParams: Procura; trilho: React.ReactNode }) {
  const q = await searchParams;
  const p = await produtoConhecido(um(q.p));
  const token = um(q.t);
  return (
    <div className="relative isolate min-h-screen px-4 pb-24 pt-28 text-white sm:px-6">
      <Fundo />
      <div className="mx-auto max-w-2xl [&_*]:!text-white/80">{trilho}</div>
      <section className="mx-auto max-w-2xl rounded-[28px] border border-white/25 bg-[rgba(110,104,96,0.55)] p-8 backdrop-blur-2xl">
        <CheckCircle2 className="size-10 text-[#00BE64]" aria-hidden />
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">{t(LOJA.obrigadoTitulo, idioma)}</h1>
        {p && <p className="mt-2 text-lg">{p.nome}</p>}
        <p className="mt-3 text-white/85">{t(LOJA.obrigadoTexto, idioma)}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {p && token && p.ficheiros.length > 0 && (
            <Link
              href={`/loja/descarregar/${token}`}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#FFD21F] px-6 font-semibold text-[#0b0b0c]"
            >
              <Download className="size-4" aria-hidden /> {t(LOJA.descarregar, idioma)}
            </Link>
          )}
          {p?.tipo === 'servico' && (
            <Link href={ligacao('/marcar', idioma).href} className="inline-flex min-h-12 items-center rounded-full bg-white/20 px-6 font-semibold">
              {t(LOJA.marcarSessao, idioma)}
            </Link>
          )}
          <Link href={idioma === 'en' ? '/en/loja' : '/loja'} className="inline-flex min-h-12 items-center rounded-full px-4 text-white/85 underline">
            {t(LOJA.voltar, idioma)}
          </Link>
        </div>
      </section>
    </div>
  );
}
