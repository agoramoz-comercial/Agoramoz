import Link from 'next/link';
import { StateBadge } from '@/components/admin/primitives';
import { ROTULO_ESTADO, type EstadoExecucao } from '@/lib/omega/execucao';

/** Peças comuns dos ecrãs do Modo avançado. */

export function Numero({ rotulo, valor, href }: { rotulo: string; valor: number | null; href?: string }) {
  const corpo = (
    <>
      <p className="text-xs tracking-[0.14em] text-[color:var(--muted)] uppercase">{rotulo}</p>
      <p className="mt-2 text-4xl font-light tracking-[-0.04em] tabular-nums">{valor === null ? 'SEM DADOS' : valor}</p>
    </>
  );
  const cls = 'block rounded-[22px] border border-[color:var(--border)] p-5';
  return href ? (
    <Link href={href} className={`${cls} hover:border-[#0b0a09]/40`}>
      {corpo}
    </Link>
  ) : (
    <div className={cls}>{corpo}</div>
  );
}

export function EstadoExec({ estado }: { estado: EstadoExecucao }) {
  return <StateBadge rotulo={ROTULO_ESTADO[estado]} />;
}

export function SemTabelas() {
  return (
    <p className="rounded-xl border border-dashed border-[color:var(--border)] p-5 text-sm text-[color:var(--muted)]">
      SEM DADOS — a migração 0046 (OMEGA) ainda não foi aplicada nesta base. Veja o «Próximo passo» na Visão geral.
    </p>
  );
}

export const botao = 'inline-flex min-h-11 items-center rounded-full bg-[#0b0a09] px-5 text-sm font-medium text-[#efe8da] hover:opacity-90 disabled:opacity-50';
export const botaoClaro = 'inline-flex min-h-11 items-center rounded-full border border-[color:var(--border)] px-5 text-sm hover:border-[#0b0a09]/40';
export const campo = 'mt-1.5 w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm';
