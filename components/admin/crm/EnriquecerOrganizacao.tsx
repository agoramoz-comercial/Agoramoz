'use client';

import { useActionState } from 'react';
import { enriquecerOrganizacao, type EstadoEnriquecer } from '@/lib/admin/enriquecer-actions';

/** Enriquecimento pelo site público: mostra o que encontrou e de onde, sem gravar nada. */
export function EnriquecerOrganizacao({ dominio }: { dominio: string }) {
  const [estado, accao, aCorrer] = useActionState<EstadoEnriquecer>(() => enriquecerOrganizacao(dominio), null);
  return (
    <section aria-labelledby="enriquecer" className="border border-[color:var(--border)] p-4 text-sm">
      <h2 id="enriquecer" className="mb-3 font-medium">
        Enriquecer pelo site
      </h2>
      <form action={accao}>
        <button type="submit" disabled={aCorrer} className="min-h-11 border border-[color:var(--border)] px-4 disabled:opacity-60">
          {aCorrer ? 'A ler o site…' : `Ler ${dominio}`}
        </button>
      </form>
      {estado && !estado.ok ? (
        <p role="status" className="mt-3 text-[color:var(--muted)]">
          {estado.mensagem}
        </p>
      ) : null}
      {estado?.ok ? (
        <dl role="status" className="mt-3 grid gap-2">
          {[
            ['Nome', estado.dados.nome],
            ['Descrição', estado.dados.descricao],
            ['Língua', estado.dados.lingua],
            ['Telefones', estado.dados.telefones.join(', ')],
            ['E-mails gerais', estado.dados.emails.join(', ')],
          ].map(([t, v]) => (
            <div key={t}>
              <dt className="text-[color:var(--muted)]">{t}</dt>
              <dd>{v || '—'}</dd>
            </div>
          ))}
          <div>
            <dt className="text-[color:var(--muted)]">Redes</dt>
            <dd className="flex flex-wrap gap-2">
              {estado.dados.redes.length
                ? estado.dados.redes.map((r) => (
                    <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                      {r.rede}
                    </a>
                  ))
                : '—'}
            </dd>
          </div>
          <p className="text-xs text-[color:var(--muted)]">Fonte: {estado.dados.url}. Nada foi gravado.</p>
        </dl>
      ) : null}
    </section>
  );
}
