'use client';

import { useEffect, useState } from 'react';
import type { Idioma } from '@/content/types';
import { SEMANA, TEXTO_SEMANA, tx } from '@/content/matrix';
import { cn } from '@/lib/utils/cn';

/**
 * MATRIX-04 — O calendário semanal de reflexão. A página é estática; o dia de
 * hoje é o do relógio do visitante, marcado depois de montar.
 */
export function Semana({ idioma }: { idioma: Idioma }) {
  const [hoje, setHoje] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o dia vem do relógio do visitante
    setHoje(new Date().getDay());
  }, []);
  // Começa à segunda-feira, como a especificação.
  const ordem = [1, 2, 3, 4, 5, 6, 0];
  return (
    <ul className="grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] sm:grid-cols-2 lg:grid-cols-4">
      {ordem.map((n) => {
        const d = SEMANA[n]!;
        const eHoje = n === hoje;
        return (
          <li
            key={n}
            aria-current={eHoje ? 'date' : undefined}
            className={cn(
              'flex flex-col gap-3 p-6',
              eHoje ? 'bg-[color:var(--color-ink-950)] text-[color:var(--color-chalk)]' : 'bg-[color:var(--surface)]',
            )}
          >
            <p className="rule-label flex items-center justify-between gap-2">
              <span className={eHoje ? 'text-[color:var(--color-steel-200)]' : 'text-[color:var(--muted)]'}>{tx(d.dia, idioma)}</span>
              {eHoje && (
                <span className="bg-[color:var(--color-energy-500)] px-2 py-0.5 text-[color:var(--color-ink-950)]">
                  {tx(TEXTO_SEMANA.hoje, idioma)}
                </span>
              )}
            </p>
            <p className="font-display text-xl font-semibold tracking-[-0.02em]">{tx(d.tema, idioma)}</p>
            <p className={cn('text-sm', eHoje ? 'text-[color:var(--color-chalk-3)]' : 'text-[color:var(--muted)]')}>
              {tx(d.mensagem, idioma)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
