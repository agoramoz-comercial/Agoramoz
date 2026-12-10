import type { Metadata } from 'next';
import { Casca, CartaoConta } from '@/components/matrix/app/Casca';
import { Botao } from '@/components/matrix/app/Botao';
import { EmBreve, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import { confirmarEmail } from '@/lib/matrix/app/conta';
import { contasLigadas, idiomaDoVisitante } from '@/lib/matrix/app/supabase';
import { T, tt } from '@/lib/matrix/app/textos';

export const metadata: Metadata = { title: 'Made In Mindset', ...SEM_INDICE, referrer: 'no-referrer' };

/** Um toque antes de gastar o token: um antivírus que abre o link não confirma nada. */
export default async function Page({ searchParams }: { searchParams: Procura }) {
  const idioma = await idiomaDoVisitante();
  if (!contasLigadas()) return <EmBreve idioma={idioma} />;
  const token = um((await searchParams).token_hash).slice(0, 200);
  return (
    <Casca>
      <CartaoConta titulo={tt(T.confirmarTitulo, idioma)} lead={tt(T.confirmarTexto, idioma)}>
        <form action={confirmarEmail}>
          <input type="hidden" name="token_hash" value={token} />
          <Botao variante="sinal" className="w-full">{tt(T.confirmar, idioma)}</Botao>
        </form>
      </CartaoConta>
    </Casca>
  );
}
