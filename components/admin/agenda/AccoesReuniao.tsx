'use client';

import { useId, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { cancelarReuniao, reagendarReuniao } from '@/lib/agendamento/agenda-actions';

/** Cancelar / Reagendar uma marcação do Cal.com, com motivo obrigatório. */
export function AccoesReuniao({ uid, titulo }: { uid: string; titulo: string }) {
  const id = useId();
  const dlg = useRef<HTMLDialogElement>(null);
  const [modo, setModo] = useState<'cancelar' | 'reagendar'>('cancelar');
  const [motivo, setMotivo] = useState('');
  const [inicio, setInicio] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aCorrer, iniciar] = useTransition();
  const router = useRouter();

  const abrir = (m: typeof modo) => {
    setModo(m);
    setMotivo('');
    setInicio('');
    setErro(null);
    dlg.current?.showModal();
  };
  const confirmar = () =>
    iniciar(async () => {
      const r =
        modo === 'cancelar'
          ? await cancelarReuniao({ uid, motivo })
          : await reagendarReuniao({ uid, motivo, inicio: inicio ? new Date(inicio).toISOString() : '' });
      if (!r.ok) return setErro(r.erro);
      dlg.current?.close();
      router.refresh();
    });

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" onClick={() => abrir('reagendar')} className="min-h-11 rounded-full border border-[color:var(--border)] px-4 text-sm">
        Reagendar
      </button>
      <button type="button" onClick={() => abrir('cancelar')} className="min-h-11 rounded-full border border-[color:var(--border)] px-4 text-sm text-[#9b1c1c]">
        Cancelar
      </button>
      <dialog ref={dlg} aria-labelledby={`${id}-t`} className="admin-cartao m-auto w-[min(32rem,calc(100vw-2rem))] border border-[color:var(--border)] p-6 backdrop:bg-black/40">
        <h2 id={`${id}-t`} className="text-lg font-medium">
          {modo === 'cancelar' ? 'Cancelar' : 'Reagendar'} «{titulo}»
        </h2>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          O Cal.com avisa a pessoa por e-mail. O motivo segue com o aviso.
        </p>
        {modo === 'reagendar' && (
          <>
            <label htmlFor={`${id}-i`} className="mt-4 block text-sm">Nova data e hora</label>
            <input id={`${id}-i`} type="datetime-local" value={inicio} onChange={(e) => setInicio(e.target.value)} className="mt-1 w-full border border-[color:var(--border)] bg-transparent px-3 py-2" />
          </>
        )}
        <label htmlFor={`${id}-m`} className="mt-4 block text-sm">Motivo</label>
        <textarea id={`${id}-m`} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} rows={3} className="mt-1 w-full border border-[color:var(--border)] bg-transparent px-3 py-2" />
        {erro && <p role="alert" className="mt-3 text-sm text-[#9b1c1c]">{erro}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => dlg.current?.close()} className="min-h-11 rounded-full border border-[color:var(--border)] px-4">Voltar</button>
          <button
            type="button"
            disabled={aCorrer || motivo.trim().length < 3 || (modo === 'reagendar' && !inicio)}
            onClick={confirmar}
            className="min-h-11 rounded-full bg-[color:var(--on-surface)] px-4 text-[color:var(--surface)] disabled:opacity-40"
          >
            {aCorrer ? 'A enviar…' : modo === 'cancelar' ? 'Cancelar marcação' : 'Reagendar'}
          </button>
        </div>
      </dialog>
    </div>
  );
}
