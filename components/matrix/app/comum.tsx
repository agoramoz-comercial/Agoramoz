import Link from 'next/link';
import type { Idioma } from '@/content/types';
import { T, tt } from '@/lib/matrix/app/textos';
import { Aviso, Casca, CartaoConta } from './Casca';

export type Procura = Promise<Record<string, string | string[] | undefined>>;
export const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/** Mensagem de erro conhecida, ou nada (um `?erro=` inventado não aparece). */
export function MensagemErro({ erro, idioma }: { erro: string; idioma: Idioma }) {
  const m = (T.erros as Record<string, { pt: string; en: string }>)[erro];
  return m ? <Aviso tipo="erro">{tt(m, idioma)}</Aviso> : null;
}

export function EmBreve({ idioma }: { idioma: Idioma }) {
  return (
    <Casca>
      <CartaoConta titulo={tt(T.emBreveTitulo, idioma)} lead={tt(T.emBreveTexto, idioma)}>
        <Link href="/matrix" className="font-semibold underline underline-offset-4">
          {tt(T.voltarMatrix, idioma)}
        </Link>
      </CartaoConta>
    </Casca>
  );
}

export const SEM_INDICE = { robots: { index: false, follow: false } } as const;
