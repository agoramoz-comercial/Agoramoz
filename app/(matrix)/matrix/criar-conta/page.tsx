import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Campo, Casca, CartaoConta, Escolha } from '@/components/matrix/app/Casca';
import { Botao, CampoFuso } from '@/components/matrix/app/Botao';
import { EmBreve, MensagemErro, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import { criarConta } from '@/lib/matrix/app/conta';
import { contasLigadas, idiomaDoVisitante, pessoaActual } from '@/lib/matrix/app/supabase';
import { PAISES, T, tt } from '@/lib/matrix/app/textos';

export const metadata: Metadata = { title: 'Made In Mindset', ...SEM_INDICE };

export default async function Page({ searchParams }: { searchParams: Procura }) {
  const idioma = await idiomaDoVisitante();
  if (!contasLigadas()) return <EmBreve idioma={idioma} />;
  if (await pessoaActual()) redirect('/matrix/app');
  const sp = await searchParams;
  return (
    <Casca>
      <CartaoConta titulo={tt(T.criarTitulo, idioma)} lead={tt(T.criarLead, idioma)}>
        <MensagemErro erro={um(sp.erro)} idioma={idioma} />
        <form action={criarConta} className="space-y-5">
          <CampoFuso />
          <Campo rotulo={tt(T.nome, idioma)} name="nome" autoComplete="given-name" required maxLength={80} />
          <Campo rotulo={tt(T.email, idioma)} name="email" type="email" autoComplete="email" required maxLength={254} />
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
          <div className="grid gap-5 sm:grid-cols-2">
            <Escolha rotulo={tt(T.pais, idioma)} name="pais" defaultValue="MZ" opcoes={PAISES.map((p) => ({ valor: p.codigo, nome: tt(p.nome, idioma) }))} />
            <Escolha
              rotulo={tt(T.idiomaPreferido, idioma)}
              name="idioma"
              defaultValue={idioma}
              opcoes={[
                { valor: 'pt', nome: 'Português' },
                { valor: 'en', nome: 'English' },
              ]}
            />
          </div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="termos" required className="mt-1 size-4" />
            <span>
              {tt(T.termos, idioma)}{' '}
              <Link href="/privacidade" className="underline underline-offset-4">{tt(T.privacidade, idioma)}</Link>
            </span>
          </label>
          <Botao variante="sinal" className="w-full">{tt(T.criarConta, idioma)}</Botao>
        </form>
        <p className="mt-6 text-sm">
          {tt(T.jaTemConta, idioma)}{' '}
          <Link href="/matrix/entrar" className="font-semibold underline underline-offset-4">{tt(T.entrar, idioma)}</Link>
        </p>
      </CartaoConta>
    </Casca>
  );
}
