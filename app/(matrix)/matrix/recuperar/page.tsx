import type { Metadata } from 'next';
import Link from 'next/link';
import { Aviso, Campo, Casca, CartaoConta } from '@/components/matrix/app/Casca';
import { Botao } from '@/components/matrix/app/Botao';
import { EmBreve, MensagemErro, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import { pedirRecuperacao } from '@/lib/matrix/app/conta';
import { contasLigadas, idiomaDoVisitante } from '@/lib/matrix/app/supabase';
import { T, tt } from '@/lib/matrix/app/textos';

export const metadata: Metadata = { title: 'Made In Mindset', ...SEM_INDICE };

export default async function Page({ searchParams }: { searchParams: Procura }) {
  const idioma = await idiomaDoVisitante();
  if (!contasLigadas()) return <EmBreve idioma={idioma} />;
  const sp = await searchParams;
  return (
    <Casca>
      <CartaoConta titulo={tt(T.recuperarTitulo, idioma)} lead={tt(T.recuperarTexto, idioma)}>
        <MensagemErro erro={um(sp.erro)} idioma={idioma} />
        {um(sp.aviso) === 'enviado' && <Aviso tipo="ok">{tt(T.recuperarEnviado, idioma)}</Aviso>}
        <form action={pedirRecuperacao} className="space-y-5">
          <Campo rotulo={tt(T.email, idioma)} name="email" type="email" autoComplete="email" required maxLength={254} />
          <Botao variante="sinal" className="w-full">{tt(T.enviarLink, idioma)}</Botao>
        </form>
        <p className="mt-6 text-sm">
          <Link href="/matrix/entrar" className="underline underline-offset-4">{tt(T.entrar, idioma)}</Link>
        </p>
      </CartaoConta>
    </Casca>
  );
}
