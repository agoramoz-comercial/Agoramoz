'use client';

import { useActionState } from 'react';
import { cifrarContactosExistentes, type EstadoCifra } from '@/lib/admin/cifra-actions';

/** Botão da administração para cifrar os contactos que já existiam (0027). */
export function CifrarContactos() {
  const [estado, accao, aCorrer] = useActionState<EstadoCifra | null>(() => cifrarContactosExistentes(), null);
  return (
    <form action={accao} className="mb-6 flex flex-wrap items-center gap-3 text-sm">
      <button type="submit" disabled={aCorrer} className="min-h-11 border border-[color:var(--border)] px-4 disabled:opacity-60">
        {aCorrer ? 'A cifrar…' : 'Cifrar contactos existentes (AES-256-GCM)'}
      </button>
      {estado ? (
        <span role="status" className={estado.ok ? 'text-[color:var(--muted)]' : 'text-[color:var(--signal)]'}>
          {estado.mensagem}
        </span>
      ) : null}
    </form>
  );
}
