'use client';

export function Imprimir() {
  return (
    <button type="button" onClick={() => window.print()} className="min-h-11 border border-[color:var(--border)] px-4 text-sm print:hidden">
      Imprimir / guardar PDF
    </button>
  );
}
