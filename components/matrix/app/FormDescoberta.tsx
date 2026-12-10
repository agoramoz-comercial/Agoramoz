'use client';

import { useEffect, useState } from 'react';
import type { Idioma } from '@/content/types';
import { DIMENSOES, tx } from '@/content/matrix';
import { CHAVE_ARMAZENAMENTO, MAX_PRIORIDADES, lerEstado } from '@/lib/matrix/avaliacao';
import { guardarAvaliacao } from '@/lib/matrix/app/dados';
import { T, tt } from '@/lib/matrix/app/textos';
import { Aviso } from './Casca';
import { Botao } from './Botao';

const IDS = DIMENSOES.map((d) => d.id);

/**
 * MATRIX-22 — Onboarding: as 10 dimensões de 1 a 10 e até 3 prioridades,
 * guardadas na conta. Sem avaliação anterior, aproveita a que a pessoa fez na
 * página pública neste navegador (localStorage), para não repetir.
 */
export function FormDescoberta({
  idioma,
  inicial,
}: {
  idioma: Idioma;
  inicial: { notas: Record<string, number>; prioridades: string[] } | null;
}) {
  const x = (b: { pt: string; en: string }) => tt(b, idioma);
  const [notas, setNotas] = useState<Record<string, number>>(inicial?.notas ?? {});
  const [prioridades, setPrioridades] = useState<string[]>(inicial?.prioridades ?? []);
  const [importada, setImportada] = useState(false);

  useEffect(() => {
    if (inicial) return;
    try {
      const lido = lerEstado(localStorage.getItem(CHAVE_ARMAZENAMENTO), IDS);
      if (Object.keys(lido.notas).length > 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- só o navegador tem o localStorage
        setNotas({ ...lido.notas });
        setPrioridades(lido.prioridades.filter((p) => lido.notas[p] !== undefined));
        setImportada(true);
      }
    } catch {
      /* sem armazenamento: começa do zero */
    }
  }, [inicial]);

  const mudarNota = (id: string, valor: string) => {
    const novas = { ...notas };
    if (valor === '') {
      delete novas[id];
      setPrioridades((ps) => ps.filter((p) => p !== id));
    } else novas[id] = Number(valor);
    setNotas(novas);
  };
  const alternar = (id: string) =>
    setPrioridades((ps) => (ps.includes(id) ? ps.filter((p) => p !== id) : ps.length >= MAX_PRIORIDADES ? ps : [...ps, id]));
  const algumaNota = Object.keys(notas).length > 0;

  return (
    <form action={guardarAvaliacao}>
      {importada && <Aviso tipo="ok">{x(T.descobertaImportada)}</Aviso>}
      <p className="text-xs text-[color:var(--muted)]">{x(T.maxPrioridades)}</p>
      <ul className="mt-3 divide-y divide-[color:var(--border)] border-y border-[color:var(--border)]">
        {DIMENSOES.map((d) => {
          const nome = tx(d.nome, idioma);
          const temNota = notas[d.id] !== undefined;
          const marcada = prioridades.includes(d.id);
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <label htmlFor={`nota_${d.id}`} className="min-w-0 flex-1 text-sm font-medium">
                {nome}
              </label>
              <select
                id={`nota_${d.id}`}
                name={`nota_${d.id}`}
                value={temNota ? String(notas[d.id]) : ''}
                onChange={(e) => mudarNota(d.id, e.target.value)}
                aria-label={`${x(T.nota)}: ${nome}`}
                className="min-h-11 w-20 border border-[color:var(--border)] bg-white px-2 text-[color:var(--color-ink-950)] tabular-nums"
              >
                <option value="">{x(T.semNota)}</option>
                {Array.from({ length: 10 }, (_, i) => String(i + 1)).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <label className="inline-flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="prioridade"
                  value={d.id}
                  checked={marcada}
                  disabled={!temNota || (!marcada && prioridades.length >= MAX_PRIORIDADES)}
                  onChange={() => alternar(d.id)}
                  className="size-4"
                />
                {x(T.prioridadeMarcar)}
              </label>
            </li>
          );
        })}
      </ul>
      <div className="mt-4">
        <Botao disabled={!algumaNota}>{x(T.guardarDescoberta)}</Botao>
      </div>
    </form>
  );
}
