'use client';

import { useActionState } from 'react';
import { apagarReuniao, criarReuniao, editarReuniao, type EstadoAgendaForm } from '@/lib/admin/agenda-actions';
import { ESTADOS_AGENDA, ROTULO_ESTADO } from '@/lib/agendamento/manual';

const campo = 'min-h-11 w-full rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3';
const botao = 'min-h-11 border border-[color:var(--border)] px-4 text-sm disabled:opacity-60';

export interface Opcao {
  id: string;
  nome: string;
}
export interface Opcoes {
  contactos: Opcao[];
  organizacoes: Opcao[];
  oportunidades: Opcao[];
}
export interface ValoresReuniao {
  id?: string;
  titulo?: string;
  inicio?: string;
  fim?: string;
  local?: string | null;
  notas?: string | null;
  estado?: string;
  contacto?: string | null;
  organizacao?: string | null;
  oportunidade?: string | null;
}

function Mensagem({ e }: { e: EstadoAgendaForm }) {
  return e ? (
    <p role="status" className={e.ok ? 'text-sm' : 'text-sm text-[color:var(--signal)]'}>
      {e.mensagem}
    </p>
  ) : null;
}

function Escolha({ nome, rotulo, itens, v }: { nome: string; rotulo: string; itens: Opcao[]; v?: string | null }) {
  return (
    <label className="grid gap-1">
      {rotulo}
      <select name={nome} defaultValue={v ?? ''} className={campo}>
        <option value="">—</option>
        {itens.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

function Campos({ v, opcoes }: { v: ValoresReuniao; opcoes: Opcoes }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 sm:col-span-2">
        Título
        <input name="titulo" required maxLength={200} defaultValue={v.titulo ?? ''} placeholder="Ex.: Reunião de diagnóstico" className={campo} />
      </label>
      <label className="grid gap-1">
        Início (hora de Maputo)
        <input name="inicio" type="datetime-local" required defaultValue={v.inicio ?? ''} className={campo} />
      </label>
      <label className="grid gap-1">
        Fim <span className="text-xs text-[color:var(--muted)]">opcional</span>
        <input name="fim" type="datetime-local" defaultValue={v.fim ?? ''} className={campo} />
      </label>
      <label className="grid gap-1">
        Local ou link
        <input name="local" maxLength={500} defaultValue={v.local ?? ''} className={campo} />
      </label>
      <label className="grid gap-1">
        Estado
        <select name="estado" defaultValue={v.estado ?? 'marcada'} className={campo}>
          {ESTADOS_AGENDA.map((e) => (
            <option key={e} value={e}>
              {ROTULO_ESTADO[e]}
            </option>
          ))}
        </select>
      </label>
      <Escolha nome="contacto" rotulo="Contacto" itens={opcoes.contactos} v={v.contacto} />
      <Escolha nome="organizacao" rotulo="Organização" itens={opcoes.organizacoes} v={v.organizacao} />
      <Escolha nome="oportunidade" rotulo="Oportunidade" itens={opcoes.oportunidades} v={v.oportunidade} />
      <label className="grid gap-1 sm:col-span-2">
        Notas
        <textarea name="notas" maxLength={2000} rows={3} defaultValue={v.notas ?? ''} className={`${campo} py-2`} />
      </label>
    </div>
  );
}

export function NovaReuniao({ opcoes }: { opcoes: Opcoes }) {
  const [e, accao, aGuardar] = useActionState<EstadoAgendaForm, FormData>(criarReuniao, null);
  return (
    <details className="mb-6 border border-[color:var(--border)] p-4 text-sm" open={Boolean(e && !e.ok)}>
      <summary className="cursor-pointer font-medium">+ Nova reunião</summary>
      <form action={accao} className="mt-4 grid gap-3">
        <Campos v={{}} opcoes={opcoes} />
        <button type="submit" disabled={aGuardar} className={botao}>
          {aGuardar ? 'A marcar…' : 'Marcar reunião'}
        </button>
        <Mensagem e={e} />
      </form>
    </details>
  );
}

export function EditarReuniao({ v, opcoes }: { v: ValoresReuniao; opcoes: Opcoes }) {
  const [e, accao, aGuardar] = useActionState<EstadoAgendaForm, FormData>(editarReuniao, null);
  const [ea, apagar, aApagar] = useActionState<EstadoAgendaForm, FormData>(apagarReuniao, null);
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer underline underline-offset-4">Editar</summary>
      <form action={accao} className="mt-3 grid gap-3">
        <input type="hidden" name="id" value={v.id} />
        <Campos v={v} opcoes={opcoes} />
        <button type="submit" disabled={aGuardar} className={botao}>
          {aGuardar ? 'A guardar…' : 'Guardar'}
        </button>
        <Mensagem e={e} />
      </form>
      <form action={apagar} className="mt-3">
        <input type="hidden" name="id" value={v.id} />
        <button type="submit" disabled={aApagar} className="min-h-11 border border-[color:var(--signal)] px-4 text-[color:var(--signal)] disabled:opacity-60">
          {aApagar ? 'A apagar…' : 'Apagar reunião'}
        </button>
        <Mensagem e={ea} />
      </form>
    </details>
  );
}
