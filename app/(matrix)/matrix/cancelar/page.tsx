import type { Metadata } from 'next';
import Link from 'next/link';
import { Aviso, Casca, CartaoConta } from '@/components/matrix/app/Casca';
import { Botao } from '@/components/matrix/app/Botao';
import { SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import { cancelarPorLigacao } from '@/lib/matrix/app/preferencias';
import { idiomaDoVisitante } from '@/lib/matrix/app/supabase';
import { T, tt } from '@/lib/matrix/app/textos';

export const metadata: Metadata = { title: 'Made In Mindset', ...SEM_INDICE, referrer: 'no-referrer' };

/** MATRIX-26 — Desligar lembretes a partir do e-mail: um toque, sem sessão. */
export default async function Page({ searchParams }: { searchParams: Procura }) {
  const idioma = await idiomaDoVisitante();
  const x = (b: { pt: string; en: string }) => tt(b, idioma);
  const sp = await searchParams;
  const estado = um(sp.estado);
  return (
    <Casca>
      <CartaoConta titulo={x(T.cancelarTitulo)} lead={estado ? undefined : x(T.cancelarTexto)}>
        {estado === 'feito' && <Aviso tipo="ok">{x(T.cancelarFeito)}</Aviso>}
        {estado === 'invalido' && <Aviso tipo="erro">{x(T.erros.link)}</Aviso>}
        {estado === 'erro' && <Aviso tipo="erro">{x(T.erros.sistema)}</Aviso>}
        {!estado && (
          <form action={cancelarPorLigacao}>
            <input type="hidden" name="u" value={um(sp.u).slice(0, 64)} />
            <input type="hidden" name="t" value={um(sp.t).slice(0, 16)} />
            <input type="hidden" name="s" value={um(sp.s).slice(0, 128)} />
            <Botao variante="sinal" className="w-full">{x(T.cancelarBotao)}</Botao>
          </form>
        )}
        <p className="mt-6 text-sm">
          <Link href="/matrix/app#lembretes" className="underline">{x(T.cancelarGerir)}</Link>
        </p>
      </CartaoConta>
    </Casca>
  );
}
