'use client';

export function Imprimir() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-full bg-[#FFD21F] px-5 py-2 text-sm font-semibold text-[#0b0b0c] print:hidden">
      Guardar em PDF / imprimir
    </button>
  );
}
