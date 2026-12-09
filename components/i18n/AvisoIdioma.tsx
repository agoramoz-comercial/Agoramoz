'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Lingua } from '@/content/types';
import { caminhoBase } from '@/lib/i18n/texto';

/**
 * IDIOMA-AUTO-04 — Depois de uma troca automática para inglês, uma faixa diz
 * porquê e oferece o português num clique (que fica gravado). Some sozinha
 * quando a pessoa escolhe; nunca aparece a quem escolheu o inglês.
 */

function lerCookie(nome: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${nome}=([^;]*)`));
  return m ? decodeURIComponent(m[1]!) : null;
}
export function gravarIdioma(idioma: Lingua) {
  document.cookie = `idioma=${idioma}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  document.cookie = 'idioma_auto=; path=/; max-age=0; samesite=lax';
}

const TEXTO: Record<Exclude<Lingua, 'pt'>, { aviso: string; manter: string }> = {
  en: { aviso: 'We are showing you this page in English, based on your browser language.', manter: 'Keep English' },
  fr: { aviso: 'Nous affichons cette page en français, selon la langue de votre navigateur.', manter: 'Rester en français' },
  es: { aviso: 'Le mostramos esta página en español, según el idioma de su navegador.', manter: 'Seguir en español' },
  de: { aviso: 'Wir zeigen Ihnen diese Seite auf Deutsch, passend zur Sprache Ihres Browsers.', manter: 'Auf Deutsch bleiben' },
  ar: { aviso: 'نعرض لك هذه الصفحة بالعربية حسب لغة متصفحك.', manter: 'البقاء بالعربية' },
};

/** O caminho português da página actual (a página inicial em qualquer língua volta a `/`). */
function emPortugues(caminho: string): string {
  if (/^\/(fr|es|de|ar)(\/|$)/.test(caminho)) return '/';
  return caminhoBase(caminho);
}

export function AvisoIdioma({ lingua }: { lingua: Lingua }) {
  const caminho = usePathname();
  const [ver, setVer] = useState(false);
  useEffect(() => {
    queueMicrotask(() => setVer(lerCookie('idioma_auto') === '1' && !lerCookie('idioma')));
  }, []);
  if (!ver || lingua === 'pt') return null;
  const x = TEXTO[lingua];
  return (
    <div
      role="region"
      aria-label="Language / Idioma"
      dir={lingua === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-x-3 bottom-3 z-[95] mx-auto max-w-xl rounded-2xl border border-white/15 bg-[#0b0f14]/95 p-4 text-sm text-white shadow-2xl backdrop-blur sm:bottom-5"
    >
      <p lang={lingua}>{x.aviso}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href={emPortugues(caminho)}
          hrefLang="pt"
          lang="pt"
          onClick={() => gravarIdioma('pt')}
          className="inline-flex min-h-11 items-center rounded-full bg-white px-4 font-medium text-black"
        >
          Ver em português
        </Link>
        <button
          type="button"
          onClick={() => {
            gravarIdioma(lingua);
            setVer(false);
          }}
          className="inline-flex min-h-11 items-center rounded-full border border-white/25 px-4"
        >
          <span lang={lingua}>{x.manter}</span>
        </button>
      </div>
    </div>
  );
}
