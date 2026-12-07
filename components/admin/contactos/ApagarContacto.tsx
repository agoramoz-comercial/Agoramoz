'use client';

import { useActionState } from 'react';
import { apagarContacto, type EstadoContactos } from '@/lib/admin/contactos-actions';

/** Apagar definitivo, só para a administração, com confirmação escrita. */
export function ApagarContacto({ id, oportunidades }: { id: string; oportunidades: number }) {
  const [estado, accao, aApagar] = useActionState<EstadoContactos, FormData>(apagarContacto, null);
  return (
    <details className="border border-[color:var(--border)] p-4 text-sm">
      <summary className="cursor-pointer font-medium">Apagar contacto</summary>
      <form action={accao} className="mt-3 grid gap-3">
        <input type="hidden" name="id" value={id} />
        <p className="text-xs text-[color:var(--muted)]">
          É definitivo. Apaga também {oportunidades === 1 ? '1 oportunidade' : `${oportunidades} oportunidades`}, as actividades, as respostas e os
          consentimentos deste contacto. Fica registado na auditoria.
        </p>
        <label className="grid gap-1">
          Escreva APAGAR para confirmar
          <input name="confirmacao" autoComplete="off" className="min-h-11 border border-[color:var(--border)] bg-[color:var(--surface)] px-3" />
        </label>
        <button type="submit" disabled={aApagar} className="min-h-11 border border-[color:var(--signal)] px-4 text-[color:var(--signal)] disabled:opacity-60">
          {aApagar ? 'A apagar…' : 'Apagar definitivamente'}
        </button>
        {estado && !estado.ok ? (
          <p role="status" className="text-[color:var(--signal)]">
            {estado.mensagem}
          </p>
        ) : null}
      </form>
    </details>
  );
}
