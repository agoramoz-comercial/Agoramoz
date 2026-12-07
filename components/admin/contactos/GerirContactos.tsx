'use client';

import { useActionState } from 'react';
import { criarContacto, importarContactos, type EstadoContactos } from '@/lib/admin/contactos-actions';

const campo = 'min-h-11 w-full rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3';
const botao = 'min-h-11 border border-[color:var(--border)] px-4 text-sm disabled:opacity-60';
const MODELO =
  'data:text/csv;charset=utf-8,' +
  encodeURIComponent('nome;email;telefone;cargo;organizacao\nAna Cossa;ana@empresa.co.mz;+258 84 000 0000;Directora;Empresa Exemplo\n');

function Estado({ estado }: { estado: EstadoContactos }) {
  if (!estado) return null;
  return (
    <div role="status" className="mt-3 text-sm">
      <p className={estado.ok ? '' : 'text-[color:var(--signal)]'}>{estado.mensagem}</p>
      {estado.erros?.length ? (
        <ul className="mt-2 list-disc pl-5 text-xs text-[color:var(--muted)]">
          {estado.erros.map((e) => (
            <li key={e.linha}>
              Linha {e.linha}: {e.motivo}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Novo contacto e importação por CSV. Tudo é cifrado no servidor antes de chegar à base. */
export function GerirContactos() {
  const [novo, criar, aCriar] = useActionState<EstadoContactos, FormData>(criarContacto, null);
  const [imp, importar, aImportar] = useActionState<EstadoContactos, FormData>(importarContactos, null);
  return (
    <div className="mb-6 grid gap-3 md:grid-cols-2">
      <details className="border border-[color:var(--border)] p-4" open={Boolean(novo && !novo.ok)}>
        <summary className="cursor-pointer text-sm font-medium">+ Novo contacto</summary>
        <form action={criar} className="mt-4 grid gap-3 text-sm">
          <label className="grid gap-1">
            Nome
            <input name="nome" required maxLength={200} className={campo} />
          </label>
          <label className="grid gap-1">
            E-mail
            <input name="email" type="email" required maxLength={254} className={campo} />
          </label>
          <label className="grid gap-1">
            Telefone <span className="text-xs text-[color:var(--muted)]">opcional</span>
            <input name="telefone" type="tel" maxLength={40} className={campo} />
          </label>
          <label className="grid gap-1">
            Cargo <span className="text-xs text-[color:var(--muted)]">opcional</span>
            <input name="cargo" maxLength={120} className={campo} />
          </label>
          <button type="submit" disabled={aCriar} className={botao}>
            {aCriar ? 'A criar…' : 'Criar contacto'}
          </button>
          <Estado estado={novo} />
        </form>
      </details>
      <details className="border border-[color:var(--border)] p-4" open={Boolean(imp)}>
        <summary className="cursor-pointer text-sm font-medium">Importar CSV</summary>
        <form action={importar} className="mt-4 grid gap-3 text-sm">
          <p className="text-xs text-[color:var(--muted)]">
            Colunas: nome, email, telefone, cargo e organização (liga pelo nome), separadas por ; ou ,. Funciona com o que se exporta do Excel, do Google Sheets
            ou de outro CRM. Até 1000 linhas. Os e-mails que já existem ficam como estão.{' '}
            <a href={MODELO} download="modelo-contactos.csv" className="underline underline-offset-4">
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
