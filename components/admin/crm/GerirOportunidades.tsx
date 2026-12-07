'use client';

import { useActionState } from 'react';
import { FASES_OPORTUNIDADE, FASE_OPORTUNIDADE } from '@/lib/admin/labels';
import { criarOportunidade, importarOportunidades, type EstadoOportunidades } from '@/lib/admin/oportunidades-actions';
import { MODELO_OPORTUNIDADES } from '@/lib/crm/oportunidades-importar';

const campo = 'min-h-11 w-full rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3';
const botao = 'min-h-11 border border-[color:var(--border)] px-4 text-sm disabled:opacity-60';
const MODELO = 'data:text/csv;charset=utf-8,' + encodeURIComponent(MODELO_OPORTUNIDADES);

function Estado({ e }: { e: EstadoOportunidades }) {
  if (!e) return null;
  return (
    <div role="status" className="text-sm">
      <p className={e.ok ? '' : 'text-[color:var(--signal)]'}>{e.mensagem}</p>
      {e.erros?.length ? (
        <ul className="mt-2 list-disc pl-5 text-xs text-[color:var(--muted)]">
          {e.erros.map((x, i) => (
            <li key={`${x.linha}-${i}`}>
              Linha {x.linha}: {x.motivo}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Nova oportunidade e importação do pipeline por CSV. */
export function GerirOportunidades({ contactos }: { contactos: { id: string; nome: string }[] }) {
  const [novo, criar, aCriar] = useActionState<EstadoOportunidades, FormData>(criarOportunidade, null);
  const [imp, importar, aImportar] = useActionState<EstadoOportunidades, FormData>(importarOportunidades, null);
  return (
    <div className="mb-6 grid gap-3 md:grid-cols-2">
      <details className="border border-[color:var(--border)] p-4 text-sm" open={Boolean(novo && !novo.ok)}>
        <summary className="cursor-pointer font-medium">+ Nova oportunidade</summary>
        <form action={criar} className="mt-4 grid gap-3">
          <label className="grid gap-1">
            Contacto
            <select name="contacto" required defaultValue="" className={campo}>
              <option value="" disabled>
                Escolha…
              </option>
              {contactos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
            <span className="text-xs text-[color:var(--muted)]">A organização vem do contacto. Falta alguém? Crie-o em Contactos ou Organizações.</span>
          </label>
          <label className="grid gap-1">
            Fase
            <select name="fase" defaultValue="novo" className={campo}>
              {FASES_OPORTUNIDADE.filter((f) => f !== 'perdido').map((f) => (
                <option key={f} value={f}>
                  {FASE_OPORTUNIDADE[f].texto}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-[1fr_6rem] gap-2">
            <label className="grid gap-1">
              Valor <span className="text-xs text-[color:var(--muted)]">opcional</span>
              <input name="valor" inputMode="decimal" className={campo} />
            </label>
            <label className="grid gap-1">
              Moeda
              <select name="moeda" defaultValue="MZN" className={campo}>
                {['MZN', 'USD', 'EUR', 'BRL'].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="grid gap-1">
            Data prevista de fecho
            <input name="fecho" type="date" className={campo} />
          </label>
          <label className="grid gap-1">
            Próxima acção
            <input name="proxima_accao" maxLength={200} className={campo} />
          </label>
          <label className="grid gap-1">
            Data da próxima acção
            <input name="proxima_data" type="date" className={campo} />
          </label>
          <button type="submit" disabled={aCriar} className={botao}>
            {aCriar ? 'A criar…' : 'Criar oportunidade'}
          </button>
          <Estado e={novo} />
        </form>
      </details>
      <details className="border border-[color:var(--border)] p-4 text-sm" open={Boolean(imp)}>
        <summary className="cursor-pointer font-medium">Importar CSV</summary>
        <form action={importar} className="mt-4 grid gap-3">
          <p className="text-xs text-[color:var(--muted)]">
            Uma oportunidade por linha: contacto (nome e/ou e-mail), organização, fase (Descoberta, Qualificação, Diagnóstico, Proposta, Negociação, Ganho),
            valor, moeda, data prevista de fecho e próxima acção. Contactos e organizações que não existam são criados. Até 1000 linhas.{' '}
            <a href={MODELO} download="modelo-oportunidades.csv" className="underline underline-offset-4">
              Descarregar modelo
            </a>
          </p>
          <input name="ficheiro" type="file" accept=".csv,text/csv" required className="text-sm" />
          <button type="submit" disabled={aImportar} className={botao}>
            {aImportar ? 'A importar…' : 'Importar'}
          </button>
          <Estado e={imp} />
        </form>
      </details>
    </div>
  );
}
