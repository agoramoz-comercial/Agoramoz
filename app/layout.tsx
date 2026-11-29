import type { Metadata, Viewport } from 'next';
import { Archivo, Chakra_Petch, Inter } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SITE } from '@/content/site';
import { SITE_URL } from '@/lib/seo/site';
import { verificacaoDosMotores } from '@/lib/seo/verificacao';
import './globals.css';

/**
 * Archivo tem eixo de peso variável e desenho neo-grotesco — aguenta os
 * tamanhos display deste sistema com tracking muito apertado sem desfazer.
 * Subset apenas `latin`: os diacríticos do português vivem todos no bloco
 * básico, pelo que `latin-ext` acrescentaria peso para nada.
 */
const archivo = Archivo({
  subsets: ['latin'],
  variable: '--font-archivo',
  display: 'swap',
  // Só o admin e os documentos ainda a usam: o site público (v3) não a pré-carrega.
  preload: false,
});
/**
 * Inter é o tipo do site público (v3) em seis línguas. `latin-ext` cobre o
 * que o bloco básico não tem (ß alemão já está; mas ő, ł, ș, ğ de nomes
 * próprios, e as aspas e travessões tipográficos de todas as línguas, sem
 * cair no tipo de recurso). `adjustFontFallback` alinha as métricas do
 * recurso para não haver salto de layout quando a fonte chega.
 */
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-inter',
  display: 'swap',
  adjustFontFallback: true,
});

/**
 * Chakra Petch é a voz techno do sistema: contadores quadrados, terminais
 * cortados na diagonal. Vive nos numerais, nos rótulos e no wordmark — nunca
 * no corpo de texto, onde a caixa quadrada cansa a leitura. Dois pesos
 * chegam: 500 para rótulos, 600 para numerais em escala de estatística.
 */
const chakra = Chakra_Petch({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-chakra',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `AGORAMOZ — ${SITE.tagline}`, template: '%s | AGORAMOZ' },
  description: SITE.description,
  openGraph: { siteName: 'AGORAMOZ', locale: 'pt_PT', type: 'website' },
  formatDetection: { telephone: false },
  // Search Console e Bing: só existe quando a variável de ambiente tem um token válido.
  verification: verificacaoDosMotores(),
};

export const viewport: Viewport = {
  themeColor: '#0A0A0B',
  width: 'device-width',
  initialScale: 1,
  // Telemóveis com recorte: o conteúdo usa env(safe-area-inset-*) para não
  // ficar debaixo do entalhe nem da barra de gestos.
  viewportFit: 'cover',
};

/**
 * Layout raiz: `<html>`, `<body>`, as fontes e os metadados. Mais nada.
 *
 * A casca de marketing vive em `app/(site)/layout.tsx`, para que `/admin`
 * possa ter casca própria — sem GSAP, sem Lenis, sem cabeçalho de marketing.
 * Enquanto tudo isso esteve aqui, corria em cada rota do domínio.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt" className={`${archivo.variable} ${inter.variable} ${chakra.variable}`}>
      <head>
        {/* Sem JS, nada do que o GSAP revelaria fica escondido. */}
        <noscript>
          <style>{`[data-animate]{visibility:visible!important;opacity:1!important;transform:none!important}`}</style>
        </noscript>
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
