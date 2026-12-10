'use client';

import { useEffect, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { cn } from '@/lib/utils/cn';

/**
 * MATRIX-20 — Botão de formulário: desactiva-se enquanto a acção corre, para
 * um duplo toque não criar duas linhas.
 */
export function Botao({
  children,
  variante = 'cheio',
  className,
  ...resto
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'cheio' | 'linha' | 'texto' | 'sinal' }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      {...resto}
      disabled={pending || resto.disabled}
      aria-busy={pending}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold transition-opacity disabled:opacity-50',
        variante === 'cheio' && 'bg-[color:var(--on-surface)] px-5 text-[color:var(--surface)]',
        variante === 'sinal' && 'bg-[color:var(--color-signal-600)] px-5 text-white',
        variante === 'linha' && 'border border-[color:var(--border)] px-4 hover:border-[color:var(--on-surface)]',
        variante === 'texto' && 'px-2 text-[color:var(--muted)] hover:text-[color:var(--on-surface)]',
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Campo escondido com o fuso do navegador (para «hoje» ser o dia da pessoa). */
export function CampoFuso() {
  const [fuso, setFuso] = useState('');
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o fuso só existe no navegador
    setFuso(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);
  return <input type="hidden" name="fuso" value={fuso} readOnly />;
}
