'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/** Copia o rascunho do follow-up: quem envia é a pessoa, pelo canal dela. */
export function CopiarRascunho({ texto }: { texto: string }) {
  const [feito, setFeito] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setFeito(true);
          setTimeout(() => setFeito(false), 2000);
        } catch {
          setFeito(false);
        }
      }}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-3 text-xs"
    >
      {feito ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      {feito ? 'Copiado' : 'Copiar rascunho'}
    </button>
  );
}
