import Link from 'next/link';
import type { Idioma } from '@/content/types';
import { cn } from '@/lib/utils/cn';

/** MATRIX-34 — Navegação entre as áreas da aplicação. */
export const AREAS = [
  { href: '/matrix/app', pt: 'Hoje', en: 'Today' },
  { href: '/matrix/app/dinheiro', pt: 'Dinheiro', en: 'Money' },
  { href: '/matrix/app/aprender', pt: 'Aprender', en: 'Learn' },
  { href: '/matrix/app/vida', pt: 'Vida', en: 'Life' },
  { href: '/matrix/app/coach', pt: 'Coach', en: 'Coach' },
] as const;

export function Navegacao({ actual, idioma }: { actual: string; idioma: Idioma }) {
  return (
    <nav aria-label={idioma === 'en' ? 'Areas' : 'Áreas'} className="-mx-1 mb-8 flex gap-1 overflow-x-auto border-b border-[color:var(--border)]">
      {AREAS.map((a) => (
        <Link
          key={a.href}
          href={a.href}
          aria-current={a.href === actual ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold whitespace-nowrap',
            a.href === actual ? 'border-[color:var(--on-surface)]' : 'border-transparent text-[color:var(--muted)] hover:text-[color:var(--on-surface)]',
          )}
        >
          {a[idioma]}
        </Link>
      ))}
    </nav>
  );
}
