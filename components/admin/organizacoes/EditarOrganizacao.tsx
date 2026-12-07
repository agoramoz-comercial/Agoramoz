'use client';

import { useActionState } from 'react';
import { adicionarPessoa, apagarOrganizacao, editarOrganizacao, type EstadoOrganizacoes } from '@/lib/admin/organizacoes-actions';
import { PAPEIS, ROTULO_PAPEL } from '@/lib/crm/organizacoes-importar';
import { CamposOrganizacao, type ValoresOrganizacao } from './FormularioOrganizacao';
import { Estado } from './GerirOrganizacoes';

const campo = 'min-h-11 w-full rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3';
const botao = 'min-h-11 border border-[color:var(--border)] px-4 text-sm disabled:opacity-60';

export function EditarOrganizacao({ id, valores }: { id: string; valores: ValoresOrganizacao }) {
  const [estado, accao, aGuardar] = useActionState<EstadoOrganizacoes, FormData>(editarOrganizacao, null);
  return (
    <details className="border border-[color:var(--border)] p-4 text-sm" open={Boolean(estado)}>
      <summary className="cursor-pointer font-medium">Editar dados</summary>
      <form action={accao} className="mt-4 grid gap-3">
        <input type="hidden" name="id" value={id} />
        <CamposOrganizacao v={valores} />
        <button type="submit" disabled={aGuardar} className={botao}>
          {aGuardar ? 'A guardar…' : 'Guardar'}
        </button>
        <Estado estado={estado} />
      </form>
    </details>
  );
}

/** Pessoa nova ligada à organização, com o papel na compra. Dados cifrados no servidor. */
export function AdicionarPessoa({ organizacao }: { organizacao: string }) {
  const [estado, accao, aCriar] = useActionState<EstadoOrganizacoes, FormData>(adicionarPessoa, null);
  return (
    <details className="mt-3 text-sm" open={Boolean(estado && !estado.ok)}>
      <summary className="cursor-pointer font-medium">+ Adicionar pessoa</summary>
      <form action={accao} className="mt-3 grid gap-2">
        <input type="hidden" name="organizacao" value={organizacao} />
        <input name="nome" required maxLength={200} placeholder="Nome" className={campo} />
        <input name="cargo" maxLength={120} placeholder="Cargo (opcional)" className={campo} />
        <select name="papel" className={campo} defaultValue="">
          <option value="">Papel na compra…</option>
          {PAPEIS.map((p) => (
            <option key={p} value={p}>
              {ROTULO_PAPEL[p]}
            </option>
          ))}
        </select>
        <input name="email" type="email" maxLength={254} placeholder="E-mail (opcional)" className={campo} />
        <input name="telefone" type="tel" maxLength={60} placeholder="Telefone (opcional)" className={campo} />
        <input name="linkedin" maxLength={300} placeholder="LinkedIn (opcional)" className={campo} />
        <input name="fonte" maxLength={300} placeholder="Fonte (de onde veio)" className={campo} />
        <input name="fonte_data" type="date" className={campo} />
        <button type="submit" disabled={aCriar} className={botao}>
          {aCriar ? 'A adicionar…' : 'Adicionar'}
        </button>
        <Estado estado={estado} />
      </form>
    </details>
  );
}

export function ApagarOrganizacao({ id, pessoas }: { id: string; pessoas: number }) {
  const [estado, accao, aApagar] = useActionState<EstadoOrganizacoes, FormData>(apagarOrganizacao, null);
  return (
    <details className="border border-[color:var(--border)] p-4 text-sm">
      <summary className="cursor-pointer font-medium">Apagar organização</summary>
      <form action={accao} className="mt-3 grid gap-3">
        <input type="hidden" name="id" value={id} />
        <p className="text-xs text-[color:var(--muted)]">
          É definitivo. {pessoas === 1 ? 'A pessoa ligada fica' : `As ${pessoas} pessoas ligadas ficam`} no CRM, sem organização, tal como as oportunidades.
          Fica registado na auditoria.
        </p>
        <label className="grid gap-1">
          Escreva APAGAR para confirmar
          <input name="confirmacao" autoComplete="off" className={campo} />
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
