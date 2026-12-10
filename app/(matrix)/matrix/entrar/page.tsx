import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Aviso, Campo, Casca, CartaoConta } from '@/components/matrix/app/Casca';
import { Botao } from '@/components/matrix/app/Botao';
import { EmBreve, MensagemErro, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import { entrar } from '@/lib/matrix/app/conta';
import { contasLigadas, idiomaDoVisitante, pessoaActual } from '@/lib/matrix/app/supabase';
import { T, tt } from '@/lib/matrix/app/textos';

export const metadata: Metadata = { title: 'Made In Mindset', ...SEM_INDICE };

export default async function Page({ searchParams }: { searchParams: Procura }) {
  const idioma = await idiomaDoVisitante();
  if (!contasLigadas()) return <EmBreve idioma={idioma} />;
  if (await pessoaActual()) redirect('/matrix/app');
  const sp = await searchParams;
  const aviso = um(sp.aviso);
  return (
    <Casca>
      <CartaoConta titulo={tt(T.entrarTitulo, idioma)}>
        <MensagemErro erro={um(sp.erro)} idioma={idioma} />
        {aviso === 'verifique' && <Aviso tipo="ok">{tt(T.verifiqueEmail, idioma)}</Aviso>}
        {aviso === 'apagada' && <Aviso tipo="ok">{tt(T.contaApagada, idioma)}</Aviso>}
        <form action={entrar} className="space-y-5">
          <Campo rotulo={tt(T.email, idioma)} name="email" type="email" autoComplete="email" required maxLength={254} />
          <Campo rotulo={tt(T.palavraPasse, idioma)} name="password" type="password" autoComplete="current-password" required maxLength={128} />
          <Botao variante="sinal" className="w-full">{tt(T.entrar, idioma)}</Botao>
        </form>
        <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
          <Link href="/matrix/recuperar" className="underline underline-offset-4">{tt(T.esqueci, idioma)}</Link>
          <span>
            {tt(T.semConta, idioma)}{' '}
            <Link href="/matrix/criar-conta" className="font-semibold underline underline-offset-4">{tt(T.criarConta, idioma)}</Link>
          </span>
        </div>
      </CartaoConta>
    </Casca>
  );
}
