'use client';

import { useActionState } from 'react';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { convidar, type EstadoConvite } from '@/lib/admin/equipa-actions';
import { VALIDADE_CONVITE_DIAS } from '@/lib/admin/equipa-gestao';

const campo = 'min-h-11 w-full rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3 text-sm font-normal';

export function ConvidarPessoa({ papeis }: { papeis: readonly { valor: string; texto: string }[] }) {
  const [estado, accao] = useActionState<EstadoConvite, FormData>(convidar, null);
  return (
    <section aria-labelledby="h-convidar" className="mb-8 border border-[color:var(--border)] p-5">
      <h2 id="h-convidar" className="font-medium">
        Convidar pessoa
      </h2>
      <p className="mt-1 text-sm text-[color:var(--muted)]">
        Recebe um e-mail com uma ligação para escolher a palavra-passe, válida {VALIDADE_CONVITE_DIAS} dias. Só entra depois de aceitar.
      </p>
      <form action={accao} key={estado ? JSON.stringify(estado) : 'inicial'} className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_auto_auto]">
        <label className="grid gap-1 text-sm font-medium">
          Nome
          <input name="nome" required minLength={2} maxLength={120} autoComplete="off" defaultValue={estado?.nome ?? ''} className={campo} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          E-mail
          <input name="email" type="email" required maxLength={254} autoComplete="off" defaultValue={estado?.email ?? ''} className={campo} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Papel
          <select name="papel" defaultValue={estado?.papel || 'comercial'} className={campo}>
            {papeis.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.texto}
              </option>
            ))}
          </select>
        </label>
        <BotaoEnviar aEnviar="A enviar…">Enviar convite</BotaoEnviar>
        {estado ? (
          <p role="alert" className="text-sm text-[color:var(--color-signal-700)] sm:col-span-full">
            {estado.erro}
          </p>
        ) : null}
      </form>
    </section>
  );
}
