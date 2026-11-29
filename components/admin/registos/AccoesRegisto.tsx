'use client';

import { useId, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { apagarRascunho, arquivarRegisto } from '@/lib/admin/registos-actions';
import { confirmaApagar, type TabelaArquivo, type TabelaRascunho } from '@/lib/admin/registos';

/**
 * Menu «…» de um registo: Arquivar/Repor (admin e comercial) e Apagar de vez
 * (só admin, só rascunhos). Apagar pede o nome escrito, num diálogo nativo
 * (foco preso e Esc fecham sem apagar). Contrato funcional:
 *   Arquivar → RPC arquivar_registo → revalida a rota → a linha sai da lista.
 *   Repor    → RPC arquivar_registo(false) → volta à lista.
 *   Apagar   → confirmação por nome → RPC apagar_rascunho → volta à lista.
 */
export function AccoesRegisto({
  nome,
  rota,
  arquivo,
  rascunho,
  arquivado,
  podeApagar,
  depois,
}: {
  nome: string;
  rota: string;
  arquivo?: { tabela: TabelaArquivo; id: string };
  rascunho?: { tabela: TabelaRascunho; id: string };
  arquivado: boolean;
  podeApagar: boolean;
  /** Para onde ir depois de apagar (a ficha deixa de existir). */
  depois?: string;
}) {
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [escrito, setEscrito] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [aCorrer, iniciar] = useTransition();
  const router = useRouter();

  const arquivar = () =>
    arquivo &&
    iniciar(async () => {
      setErro(null);
      const r = await arquivarRegisto({ ...arquivo, arquivar: !arquivado, rota });
      if (!r.ok) setErro(r.erro);
      else router.refresh();
    });

  const apagar = () =>
    rascunho &&
    iniciar(async () => {
      setErro(null);
      const r = await apagarRascunho({ ...rascunho, rota });
      if (!r.ok) return setErro(r.erro);
      dialogo.current?.close();
      if (depois) router.push(depois);
      else router.refresh();
    });

  if (!arquivo && !(rascunho && podeApagar)) return null;

  return (
    <div className="relative inline-flex flex-col items-end gap-1">
      <details className="group relative">
        <summary
          aria-label={`Acções sobre ${nome}`}
          className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-[color:var(--border)] text-lg leading-none hover:bg-[color:var(--surface-raised)]"
        >
          …
        </summary>
        <div
          role="menu"
          className="admin-cartao absolute end-0 top-12 z-20 grid min-w-48 gap-1 border border-[color:var(--border)] p-2 text-sm shadow-lg"
        >
          {arquivo && (
            <button role="menuitem" type="button" disabled={aCorrer} onClick={arquivar} className="rounded-xl px-3 py-2 text-start hover:bg-[color:var(--surface)]">
              {arquivado ? 'Repor' : 'Arquivar'}
            </button>
          )}
          {rascunho && podeApagar && (
            <button
              role="menuitem"
              type="button"
              disabled={aCorrer}
              onClick={() => {
                setEscrito('');
                setErro(null);
                setAberto(true);
                dialogo.current?.showModal();
              }}
              className="rounded-xl px-3 py-2 text-start text-[#9b1c1c] hover:bg-[color:var(--surface)]"
            >
              Apagar de vez…
            </button>
          )}
        </div>
      </details>
      {erro && !aberto && (
        <p role="alert" className="max-w-64 text-end text-xs text-[#9b1c1c]">
          {erro}
        </p>
      )}

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-labelledby={`${id}-t`}
        className="admin-cartao m-auto w-[min(32rem,calc(100vw-2rem))] border border-[color:var(--border)] p-6 backdrop:bg-black/40"
      >
        <h2 id={`${id}-t`} className="text-lg font-medium">
          Apagar «{nome}»?
        </h2>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Só se apagam rascunhos sem nada ligado. Não há forma de desfazer. Para continuar, escreva o nome exacto.
        </p>
        <label htmlFor={`${id}-n`} className="mt-4 block text-sm">
          Nome
        </label>
        <input
          id={`${id}-n`}
          value={escrito}
          onChange={(e) => setEscrito(e.target.value)}
          autoComplete="off"
          className="mt-1 w-full border border-[color:var(--border)] bg-transparent px-3 py-2"
        />
        {erro && (
          <p role="alert" className="mt-3 text-sm text-[#9b1c1c]">
            {erro}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => dialogo.current?.close()} className="min-h-11 rounded-full border border-[color:var(--border)] px-4">
            Cancelar
          </button>
          <button
            type="button"
            disabled={!confirmaApagar(nome, escrito) || aCorrer}
            onClick={apagar}
            className="min-h-11 rounded-full bg-[#9b1c1c] px-4 text-white disabled:opacity-40"
          >
            {aCorrer ? 'A apagar…' : 'Apagar de vez'}
          </button>
        </div>
      </dialog>
    </div>
  );
}
