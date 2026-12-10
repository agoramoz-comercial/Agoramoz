import Link from 'next/link';
import { Mark } from '@/components/brand/Mark';

/** MATRIX-19 — Casca das páginas de conta e do painel: sem o menu de marketing. */
export function Casca({ children, direita }: { children: React.ReactNode; direita?: React.ReactNode }) {
  return (
    <div data-surface="light" className="min-h-dvh bg-[color:var(--surface)] text-[color:var(--on-surface)]">
      <header className="border-b border-[color:var(--border)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/matrix" className="inline-flex min-h-11 items-center gap-2.5">
            <Mark className="h-5 w-auto" />
            <span className="font-techno text-sm font-semibold tracking-[0.16em] uppercase">Made In Mindset</span>
          </Link>
          {direita}
        </div>
      </header>
      <main id="conteudo" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {children}
      </main>
    </div>
  );
}

/** Cartão estreito das páginas de conta (entrar, criar, recuperar). */
export function CartaoConta({ titulo, lead, children }: { titulo: string; lead?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-[length:var(--text-h3)] font-semibold tracking-[-0.02em] sm:text-3xl">{titulo}</h1>
      {lead && <p className="mt-3 text-sm text-[color:var(--muted)]">{lead}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}

export function Aviso({ tipo, children }: { tipo: 'erro' | 'ok'; children: React.ReactNode }) {
  return (
    <p
      role={tipo === 'erro' ? 'alert' : 'status'}
      className={
        tipo === 'erro'
          ? 'mb-6 border-l-2 border-[color:var(--color-signal-600)] bg-[color:var(--surface-raised)] px-4 py-3 text-sm'
          : 'mb-6 border-l-2 border-[color:var(--color-dado)] bg-[color:var(--surface-raised)] px-4 py-3 text-sm'
      }
    >
      {children}
    </p>
  );
}

const CAMPO =
  'mt-1.5 block min-h-11 w-full border border-[color:var(--border)] bg-white px-3 text-[0.9375rem] text-[color:var(--color-ink-950)] focus:border-[color:var(--on-surface)] focus:outline-none';

export function Campo({
  rotulo,
  ajuda,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { rotulo: string; ajuda?: string }) {
  return (
    <label className="block text-sm font-medium">
      {rotulo}
      <input {...input} className={CAMPO} />
      {ajuda && <span className="mt-1 block text-xs font-normal text-[color:var(--muted)]">{ajuda}</span>}
    </label>
  );
}

export function Escolha({
  rotulo,
  opcoes,
  ...select
}: React.SelectHTMLAttributes<HTMLSelectElement> & { rotulo: string; opcoes: readonly { valor: string; nome: string }[] }) {
  return (
    <label className="block text-sm font-medium">
      {rotulo}
      <select {...select} className={CAMPO}>
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Texto({ rotulo, ...area }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { rotulo: string }) {
  return (
    <label className="block text-sm font-medium">
      {rotulo}
      <textarea rows={3} {...area} className={`${CAMPO} py-2`} />
    </label>
  );
}
