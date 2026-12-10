import type { Metadata } from 'next';
import { Campo, Casca, CartaoConta } from '@/components/matrix/app/Casca';
import { Botao } from '@/components/matrix/app/Botao';
import { EmBreve, MensagemErro, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import { definirPalavraPasse } from '@/lib/matrix/app/conta';
import { contasLigadas, idiomaDoVisitante } from '@/lib/matrix/app/supabase';
import { T, tt } from '@/lib/matrix/app/textos';

export const metadata: Metadata = { title: 'Made In Mindset', ...SEM_INDICE, referrer: 'no-referrer' };

export default async function Page({ searchParams }: { searchParams: Procura }) {
  const idioma = await idiomaDoVisitante();
  if (!contasLigadas()) return <EmBreve idioma={idioma} />;
  const sp = await searchParams;
  return (
    <Casca>
      <CartaoConta titulo={tt(T.novaTitulo, idioma)}>
        <MensagemErro erro={um(sp.erro)} idioma={idioma} />
        <form action={definirPalavraPasse} className="space-y-5">
          <input type="hidden" name="token_hash" value={um(sp.token_hash).slice(0, 200)} />
          <Campo
            rotulo={tt(T.palavraPasse, idioma)}
            ajuda={tt(T.regraPalavraPasse, idioma)}
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={128}
          />
          <Botao variante="sinal" className="w-full">{tt(T.novaGuardar, idioma)}</Botao>
        </form>
      </CartaoConta>
    </Casca>
  );
}
