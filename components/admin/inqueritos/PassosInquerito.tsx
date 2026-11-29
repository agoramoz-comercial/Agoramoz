import Link from 'next/link';
import type { Passo } from '@/lib/admin/inqueritos-lista';
import { cn } from '@/lib/utils/cn';

const ROTULOS: readonly { passo: Passo; rotulo: string }[] = [
  { passo: 'resumo', rotulo: '1 · Resumo e revisão' },
  { passo: 'perguntas', rotulo: '2 · Perguntas' },
  { passo: 'partilha', rotulo: '3 · Partilha' },
  { passo: 'resultados', rotulo: '4 · Resultados' },
];

/**
 * INQ-PASSOS-01 — O inquérito em quatro passos, pela ordem do trabalho.
 * São ligações (o passo vive no URL); «Resultados» é a página que já existia.
 */
export function PassosInquerito({ base, activo }: { base: string; activo: Passo }) {
  return (
    <nav aria-label="Passos do inquérito" className="mb-8">
      <ol role="list" className="flex flex-wrap gap-2">
        {ROTULOS.map((r) => (
          <li key={r.passo}>
            <Link
              href={r.passo === 'resultados' ? `${base}/resultados` : `${base}?passo=${r.passo}`}
              aria-current={activo === r.passo ? 'step' : undefined}
              className={cn(
                'inline-flex min-h-10 items-center rounded-full border px-4 text-sm whitespace-nowrap',
                activo === r.passo
                  ? 'border-[#0b0a09] bg-[#0b0a09] text-[#efe8da]'
                  : 'border-[color:var(--border)] bg-[color:var(--surface-raised)] hover:border-[#0b0a09]/40',
              )}
            >
              {r.rotulo}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
