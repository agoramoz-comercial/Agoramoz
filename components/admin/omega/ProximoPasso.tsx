'use client';

import { useState } from 'react';
import type { ProximoPasso as Passo } from '@/lib/omega/proximo-passo';

/** OMX-NEXT — O cartão «Próximo passo»: o passo-a-passo humano e o prompt pronto a colar. */
export function ProximoPasso({ passo, escuro = true }: { passo: Passo; escuro?: boolean }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(passo.prompt);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }
  return (
    <section
      aria-labelledby="proximo-passo"
      className={escuro ? 'rounded-[28px] bg-[#0b0a09] p-6 text-[#efe8da] sm:p-8' : 'rounded-[28px] border border-[color:var(--border)] p-6 sm:p-8'}
    >
      <p className="text-xs tracking-[0.16em] uppercase opacity-70">Próximo passo · {passo.origem}</p>
      <h2 id="proximo-passo" className="mt-2 text-2xl font-medium tracking-[-0.02em]">
        {passo.titulo}
      </h2>
      <p className="mt-2 max-w-[70ch] text-sm opacity-80">{passo.porque}</p>
      <ol className="mt-5 grid gap-2 text-sm">
        {passo.passos.map((p, i) => (
          <li key={p} className="grid grid-cols-[2rem_1fr] gap-2">
            <span className="tabular-nums opacity-60">[{String(i + 1).padStart(2, '0')}]</span>
            <span>{p}</span>
          </li>
        ))}
      </ol>
      <details className="mt-6">
        <summary className="cursor-pointer text-sm font-medium">Ver o prompt avançado para colar no Claude Code</summary>
        <pre className="mt-3 max-h-80 overflow-auto rounded-xl bg-white/10 p-4 text-xs whitespace-pre-wrap">{passo.prompt}</pre>
      </details>
      <button
        type="button"
        onClick={copiar}
        className="mt-5 inline-flex min-h-11 items-center rounded-full bg-[#e9a35c] px-5 text-sm font-medium text-[#0b0a09] hover:opacity-90"
      >
        {copiado ? 'Prompt copiado' : 'Copiar prompt'}
      </button>
      <p className="mt-3 text-xs opacity-60">Nunca cole chaves ou palavras-passe no chat: vão para as variáveis da Vercel.</p>
    </section>
  );
}
