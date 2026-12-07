'use client';

import { useActionState } from 'react';
import { editarContacto, type EstadoContactos } from '@/lib/admin/contactos-actions';
import { PAPEIS, ROTULO_PAPEL } from '@/lib/crm/organizacoes-importar';

const campo = 'min-h-11 w-full rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3';

export interface ValoresContacto {
  nome: string;
  email: string | null;
  telefone: string | null;
  cargo: string | null;
  papel: string | null;
  linkedin: string | null;
  fonte: string | null;
  fonte_data: string | null;
  organizacao: string | null;
}

/** Editar o contacto e ligá-lo (ou desligá-lo) de uma organização. */
export function EditarContacto({ id, v, organizacoes }: { id: string; v: ValoresContacto; organizacoes: { id: string; nome: string }[] }) {
  const [estado, accao, aGuardar] = useActionState<EstadoContactos, FormData>(editarContacto, null);
  const r = (t: string, el: React.ReactNode) => (
    <label className="grid gap-1">
      {t}
      {el}
    </label>
  );
  return (
    <details className="border border-[color:var(--border)] p-4 text-sm" open={Boolean(estado)}>
      <summary className="cursor-pointer font-medium">Editar contacto</summary>
      <form action={accao} className="mt-3 grid gap-2">
        <input type="hidden" name="id" value={id} />
        {r('Nome', <input name="nome" required maxLength={200} defaultValue={v.nome} className={campo} />)}
        {r(
          'Organização',
          <select name="organizacao" defaultValue={v.organizacao ?? ''} className={campo}>
            <option value="">Sem organização</option>
            {organizacoes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>,
        )}
        {r(
          'Papel na compra',
          <select name="papel" defaultValue={v.papel ?? ''} className={campo}>
            <option value="">—</option>
            {PAPEIS.map((p) => (
              <option key={p} value={p}>
                {ROTULO_PAPEL[p]}
              </option>
            ))}
          </select>,
        )}
        {r('Cargo', <input name="cargo" maxLength={120} defaultValue={v.cargo ?? ''} className={campo} />)}
        {r('E-mail', <input name="email" type="email" maxLength={254} defaultValue={v.email ?? ''} className={campo} />)}
        {r('Telefone', <input name="telefone" type="tel" maxLength={60} defaultValue={v.telefone ?? ''} className={campo} />)}
        {r('LinkedIn', <input name="linkedin" maxLength={300} defaultValue={v.linkedin ?? ''} className={campo} />)}
        {r('Fonte', <input name="fonte" maxLength={300} defaultValue={v.fonte ?? ''} className={campo} />)}
        {r('Data da fonte', <input name="fonte_data" type="date" defaultValue={v.fonte_data ?? ''} className={campo} />)}
        <button type="submit" disabled={aGuardar} className="min-h-11 border border-[color:var(--border)] px-4 disabled:opacity-60">
          {aGuardar ? 'A guardar…' : 'Guardar'}
        </button>
        {estado ? (
          <p role="status" className={estado.ok ? '' : 'text-[color:var(--signal)]'}>
            {estado.mensagem}
          </p>
        ) : null}
      </form>
    </details>
  );
}
