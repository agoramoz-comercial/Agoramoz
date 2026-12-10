import type { Metadata } from 'next';
import { CartaoConta, Casca } from '@/components/matrix/app/Casca';
import { SEM_INDICE } from '@/components/matrix/app/comum';

/**
 * MATRIX-64 — Página sem rede. Estática e sem dados pessoais: é a única página
 * que o service worker guarda. Bilingue porque não sabe quem está a ver.
 */
export const metadata: Metadata = { title: 'Sem ligação · Made In Mindset', ...SEM_INDICE };
export const dynamic = 'force-static';

export default function Offline() {
  return (
    <Casca>
      <CartaoConta titulo="Sem ligação · You are offline">
        <div className="space-y-4 text-sm">
          <p lang="pt-PT">
            O Made In Mindset precisa de rede para mostrar os seus dados: não guardamos as suas páginas no aparelho, para que ninguém as veja sem
            entrar na conta. Quando a ligação voltar, recarregue a página.
          </p>
          <p lang="en">
            Made In Mindset needs a connection to show your data: we do not store your pages on the device, so no one can see them without
            signing in. When the connection is back, reload the page.
          </p>
          {/* Recarregamento completo de propósito: sem rede, a navegação do cliente não serve. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/matrix/app" className="inline-flex min-h-11 items-center bg-[color:var(--on-surface)] px-5 font-semibold text-[color:var(--surface)]">
            Tentar de novo · Try again
          </a>
        </div>
      </CartaoConta>
    </Casca>
  );
}
