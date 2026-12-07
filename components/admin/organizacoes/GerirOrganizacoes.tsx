'use client';

import { useActionState } from 'react';
import { criarOrganizacao, importarOrganizacoes, type EstadoOrganizacoes } from '@/lib/admin/organizacoes-actions';
import { CABECALHO_MODELO } from '@/lib/crm/organizacoes-importar';
import { CamposOrganizacao } from './FormularioOrganizacao';

// Rota de ficheiro (CSV), não uma página: `<a>` simples.
const EXPORTAR = '/admin/organizacoes/exportar';
const botao = 'min-h-11 border border-[color:var(--border)] px-4 text-sm disabled:opacity-60';
const MODELO = 'data:text/csv;charset=utf-8,' + encodeURIComponent(`${CABECALHO_MODELO}\n`);

export function Estado({ estado }: { estado: EstadoOrganizacoes }) {
  if (!estado) return null;
  return (
    <div role="status" className="mt-3 text-sm">
      <p className={estado.ok ? '' : 'text-[color:var(--signal)]'}>{estado.mensagem}</p>
      {estado.erros?.length ? (
        <ul className="mt-2 list-disc pl-5 text-xs text-[color:var(--muted)]">
          {estado.erros.map((e, i) => (
            <li key={`${e.linha}-${i}`}>
              Linha {e.linha}: {e.motivo}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Nova organização, importação e exportação em CSV. */
export function GerirOrganizacoes({ podeEscrever }: { podeEscrever: boolean }) {
  const [novo, criar, aCriar] = useActionState<EstadoOrganizacoes, FormData>(criarOrganizacao, null);
  const [imp, importar, aImportar] = useActionState<EstadoOrganizacoes, FormData>(importarOrganizacoes, null);
  if (!podeEscrever) return null;
  return (
    <div className="mb-6 grid gap-3">
      <div className="flex flex-wrap gap-3">
        <a href={EXPORTAR} download className={`${botao} inline-flex items-center`}>
          Exportar CSV
        </a>
      </div>
      <details className="border border-[color:var(--border)] p-4" open={Boolean(novo && !novo.ok)}>
        <summary className="cursor-pointer text-sm font-medium">+ Nova organização</summary>
        <form action={criar} className="mt-4 grid gap-3 text-sm">
          <CamposOrganizacao />
          <button type="submit" disabled={aCriar} className={botao}>
            {aCriar ? 'A criar…' : 'Criar organização'}
          </button>
          <Estado estado={novo} />
        </form>
      </details>
      <details className="border border-[color:var(--border)] p-4" open={Boolean(imp)}>
        <summary className="cursor-pointer text-sm font-medium">Importar CSV</summary>
        <form action={importar} className="mt-4 grid gap-3 text-sm">
          <p className="text-xs text-[color:var(--muted)]">
            Uma organização por linha, com o decisor e o influenciador nas colunas próprias (opcional). Separador ; ou ,. Até 1000 linhas. As que já existem
            (mesmo nome ou website) não se duplicam. Indique sempre a fonte e a data: só dados reais.{' '}
            <a href={MODELO} download="modelo-organizacoes.csv" className="underline underline-offset-4">
              Descarregar modelo
            </a>
          </p>
          <input name="ficheiro" type="file" accept=".csv,text/csv" required className="text-sm" />
          <button type="submit" disabled={aImportar} className={botao}>
            {aImportar ? 'A importar…' : 'Importar'}
          </button>
          <Estado estado={imp} />
        </form>
      </details>
    </div>
  );
}
