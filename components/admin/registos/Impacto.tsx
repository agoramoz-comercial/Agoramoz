'use client';

import { useEffect, useState } from 'react';

/** Conta na base o que a acção vai afectar, antes de alguém confirmar. `contar` e `ids` têm de ser estáveis. */
export function Impacto<T>({
  ids,
  contar,
  descrever,
}: {
  ids: readonly string[];
  contar: (ids: string[]) => Promise<T | null>;
  descrever: (i: T) => string[];
}) {
  const [i, setI] = useState<{ valor: T | null } | 'a-contar'>('a-contar');
  useEffect(() => {
    let vivo = true;
    contar([...ids])
      .catch(() => null)
      .then((valor) => vivo && setI({ valor }));
    return () => {
      vivo = false;
    };
  }, [contar, ids]);
  const linhas =
    i === 'a-contar' ? ['A contar o que vai ser afectado…'] : i.valor === null ? ['Não foi possível contar o que vai ser afectado.'] : descrever(i.valor);
  return (
    <ul role="list" aria-live="polite" className="mt-4 grid gap-1 text-sm font-medium empty:hidden">
      {linhas.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  );
}
