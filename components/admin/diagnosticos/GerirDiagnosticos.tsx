'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Button } from '@/components/ui/Button';
import { gerirDiagnosticos } from '@/lib/admin/diagnosticos-gestao-actions';
import { MAXIMO_LOTE, MOTIVOS_CANCELAR, PALAVRA_ELIMINAR, type AccaoDiagnostico, type VistaDiagnosticos } from '@/lib/admin/diagnosticos-gestao';

const ROTULO: Record<AccaoDiagnostico, string> = {
  cancelar: 'Cancelar',
  repor: 'Repor na lista',
  apagar: 'Apagar',
  recuperar: 'Recuperar',
  eliminar: 'Eliminar de vez',
};

const EXPLICA: Record<AccaoDiagnostico, string> = {
  cancelar: 'Sai de «Por rever» e fica em «Cancelados». Pode repor quando quiser.',
  repor: 'Volta à lista no estado em que estava.',
  apagar: 'Passa para a reciclagem, de onde um administrador o pode recuperar. O contacto não é apagado.',
  recuperar: 'Volta à lista, com a oportunidade que tiver sido apagada em conjunto.',
  eliminar: 'Apaga o diagnóstico e as respostas para sempre. O contacto fica. Não há forma de desfazer.',
};

const nome = (q: number) => (q === 1 ? '1 diagnóstico' : `${q} diagnósticos`);

/** A caixa de selecção de uma linha; pertence ao formulário da barra pelo atributo `form`. */
export function EscolherLinha({ form, id, rotulo }: { form: string; id: string; rotulo: string }) {
  return (
    <label className="-m-2 inline-flex size-11 cursor-pointer items-center justify-center">
      <input type="checkbox" form={form} name="ids" value={id} aria-label={`Seleccionar ${rotulo}`} className="size-5 accent-[#e9a35c]" />
    </label>
  );
}

/**
 * Acções sobre um diagnóstico (ficha, com `ids`) ou vários (lista, pelas caixas
 * marcadas). Cada botão abre um diálogo que explica o efeito; só «Confirmar»
 * envia. Contrato: botão → diálogo → Server Action → RPC gerir_diagnosticos →
 * volta à lista com a mensagem do que foi feito.
 */
export function GerirDiagnosticos({
  form,
  vista,
  accoes,
  ids,
}: {
  form: string;
  vista: VistaDiagnosticos;
  accoes: readonly AccaoDiagnostico[];
  ids?: readonly string[];
}) {
  const base = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [marcados, setMarcados] = useState(0);
  const [accao, setAccao] = useState<AccaoDiagnostico | null>(null);
  const [palavra, setPalavra] = useState('');
  const total = ids ? ids.length : marcados;

  const caixas = () => [...document.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="ids"][form="${form}"]`)];
  const contar = () => setMarcados(caixas().filter((c) => c.checked).length);

  useEffect(() => {
    if (ids) return;
    const ouvir = () => setMarcados(document.querySelectorAll(`input[name="ids"][form="${form}"]:checked`).length);
    ouvir(); // o browser pode repor caixas marcadas ao voltar atrás
    document.addEventListener('change', ouvir);
    return () => document.removeEventListener('change', ouvir);
  }, [form, ids]);

  if (accoes.length === 0) return null;

  const marcar = (valor: boolean) => {
    caixas().forEach((c, i) => (c.checked = valor && i < MAXIMO_LOTE));
    contar();
  };
  const abrir = (a: AccaoDiagnostico) => {
    setAccao(a);
    setPalavra('');
    dialogo.current?.showModal();
  };
  // A página é a mesma depois da acção: fecha-se o diálogo e limpa-se a selecção.
  const enviar = async (dados: FormData) => {
    try {
      await gerirDiagnosticos(dados);
    } finally {
      dialogo.current?.close();
      if (!ids) marcar(false);
    }
  };
  const perigo = accao === 'apagar' || accao === 'eliminar';

  return (
    <form id={form} action={enviar} className={ids ? undefined : 'sticky top-36 z-20 mb-4 lg:top-24'}>
      <input type="hidden" name="vista" value={vista} />
      <input type="hidden" name="accao" value={accao ?? ''} />
      {ids?.map((i) => <input key={i} type="hidden" name="ids" value={i} />)}

      <div className={ids ? 'flex flex-wrap gap-2' : 'admin-cartao flex flex-wrap items-center gap-2 rounded-[24px] border border-[color:var(--border)] p-3'}>
        {ids ? null : (
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => marcar(total === 0)}>
              {total === 0 ? 'Seleccionar todos' : 'Limpar selecção'}
            </Button>
            <p aria-live="polite" className="me-auto px-1 text-sm text-[color:var(--muted)]">
              {total === 0 ? 'Marque os diagnósticos a tratar.' : `${total} ${total === 1 ? 'seleccionado' : 'seleccionados'}`}
            </p>
          </>
        )}
        {accoes.map((a) => (
          <Button key={a} type="button" variant="outline" size="sm" disabled={total === 0} onClick={() => abrir(a)}>
            {ROTULO[a]}
          </Button>
        ))}
      </div>

      <dialog
        ref={dialogo}
        onClose={() => setAccao(null)}
        aria-labelledby={`${base}-t`}
        className="admin-cartao m-auto w-[min(32rem,calc(100vw-2rem))] border border-[color:var(--border)] p-6 backdrop:bg-black/40"
      >
        {accao ? (
          <>
            <h2 id={`${base}-t`} className="text-lg font-medium">
              {ROTULO[accao]}: {nome(total)}?
            </h2>
            <p className="mt-2 text-sm text-[color:var(--muted)]">{EXPLICA[accao]}</p>

            {accao === 'cancelar' ? (
              <fieldset className="mt-4">
                <legend className="text-sm font-medium">Motivo</legend>
                <div className="mt-1 grid grid-cols-2 gap-x-4">
                  {Object.entries(MOTIVOS_CANCELAR).map(([v, t], i) => (
                    <label key={v} className="flex min-h-11 items-center gap-2 text-sm">
                      <input type="radio" name="motivo" value={v} defaultChecked={i === 0} className="size-4 accent-[#e9a35c]" />
                      {t}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}

            {accao === 'apagar' ? (
              <label className="mt-4 flex items-start gap-3 text-sm">
                <input type="checkbox" name="oportunidade" value="sim" className="mt-0.5 size-5 shrink-0 accent-[#e9a35c]" />
                <span>
                  Apagar também a oportunidade ligada no Pipeline
                  <span className="block text-xs text-[color:var(--muted)]">
                    As que estão ganhas ou têm proposta, factura ou encomenda ficam sempre.
                  </span>
                </span>
              </label>
            ) : null}

            {accao === 'eliminar' ? (
              <label className="mt-4 block text-sm">
                Escreva {PALAVRA_ELIMINAR} para confirmar
                <input
                  name="confirmacao"
                  value={palavra}
                  onChange={(e) => setPalavra(e.target.value)}
                  autoComplete="off"
                  className="mt-1 min-h-11 w-full border border-[color:var(--border)] bg-transparent px-3"
                />
              </label>
            ) : null}

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => dialogo.current?.close()}>
                Voltar
              </Button>
              <BotaoEnviar
                variant="solid"
                size="sm"
                aEnviar="A tratar…"
                disabled={accao === 'eliminar' && palavra.trim() !== PALAVRA_ELIMINAR}
                className={perigo ? 'rounded-full bg-[#9b1c1c] text-white hover:bg-[#7f1616]' : 'rounded-full'}
              >
                {accao === 'cancelar' ? 'Confirmar cancelamento' : ROTULO[accao]}
              </BotaoEnviar>
            </div>
          </>
        ) : null}
      </dialog>
    </form>
  );
}
