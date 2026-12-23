import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { inputClass } from '@/components/form/Field';
import { Button } from '@/components/ui/Button';
import { lerConvite } from '@/lib/auth/convite';
import { aceitarConvite } from '@/lib/auth/convite-actions';
import { MAXIMO, MENSAGEM, MINIMO } from '@/lib/auth/palavra-passe';

// `no-referrer`: o código do convite vai no endereço e não pode seguir para mais lado nenhum.
export const metadata: Metadata = { title: 'Convite', referrer: 'no-referrer' };

/** Só abrir a página não gasta o convite: um antivírus que visita ligações não o consome. */
export default async function ConvitePage({ searchParams }: { searchParams: Promise<{ c?: string | string[]; erro?: string }> }) {
  const { c, erro } = await searchParams;
  const codigo = typeof c === 'string' ? c : '';
  const convite = await lerConvite(codigo);
  const mensagem = erro && Object.hasOwn(MENSAGEM, erro) ? MENSAGEM[erro as keyof typeof MENSAGEM] : null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[26rem] flex-col justify-center px-6 py-16">
      <Logo variant="mark" className="h-9 w-auto" href={null} />
      {!convite ? (
        <>
          <h1 className="mt-8 text-[length:var(--text-h3)] tracking-[-0.02em]">Este convite já não é válido</h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">Pode ter expirado, sido cancelado ou já ter sido usado. Peça um convite novo a quem o convidou.</p>
          <Link href="/admin/entrar" className="mt-6 text-sm underline">
            Já tenho palavra-passe: entrar
          </Link>
        </>
      ) : (
        <>
          <h1 className="mt-8 text-[length:var(--text-h3)] tracking-[-0.02em]">Olá, {convite.nome}</h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            Escolha a palavra-passe com que vai entrar na área da AGORAMOZ. O seu acesso fica ligado a <b className="break-words">{convite.email}</b>.
          </p>
          {mensagem ? (
            <p role="alert" className="mt-6 border border-[color:var(--color-signal-600)] px-4 py-3 text-sm text-[color:var(--color-signal-700)]">
              {mensagem}
            </p>
          ) : null}
          <form action={aceitarConvite} className="mt-8 flex flex-col gap-5">
            <input type="hidden" name="c" value={codigo} />
            <input type="hidden" name="username" autoComplete="username" value={convite.email} readOnly />
            {(
              [
                ['nova', `Palavra-passe (mínimo ${MINIMO} caracteres)`],
                ['confirmacao', 'Repita a palavra-passe'],
              ] as const
            ).map(([nome, rotulo]) => (
              <div key={nome} className="flex flex-col gap-2">
                <label htmlFor={nome} className="text-sm font-medium">
                  {rotulo}
                </label>
                <input id={nome} name={nome} type="password" autoComplete="new-password" minLength={MINIMO} maxLength={MAXIMO} required className={inputClass} />
              </div>
            ))}
            <Button type="submit" size="lg" variant="solid">
              Aceitar e entrar
            </Button>
          </form>
        </>
      )}
    </main>
  );
}
