'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Button } from '@/components/ui/Button';
import { MAXIMO_LOTE, PALAVRA_ELIMINAR } from '@/lib/admin/diagnosticos-gestao';

/** A caixa de selecção de uma linha; pertence ao formulário da barra pelo atributo `form`. */
export function EscolherLinha({ form, id, rotulo }: { form: string; id: string; rotulo: string }) {
  return (
    <label className="-m-2 inline-flex size-11 cursor-pointer items-center justify-center">
      <input type="checkbox" form={form} name="ids" value={id} aria-label={`Seleccionar ${rotulo}`} className="size-5 accent-[#e9a35c]" />
    </label>
  );
}

/**
 * LOTE-01 — Acções sobre um registo (ficha, com `ids`) ou vários (lista, pelas
 * caixas marcadas). Cada botão abre um diálogo que explica o efeito; só o botão
 * do diálogo envia. Contrato: botão → diálogo → Server Action → RPC → volta à
 * lista com a mensagem do que foi feito. Quem usa dá os textos, a acção e o que
 * mais o diálogo precisar de perguntar (`corpo`).
 */
export function GerirLote<A extends string>({
  form,
  accoes,
  ids,
  campos,
  unidade,
  rotulos,
  explica,
  confirmar,
  corpo,
  enviar,
}: {
  form: string;
  accoes: readonly A[];
  ids?: readonly string[];
  /** Campos escondidos que seguem com o pedido (vista, tipo). */
  campos: Readonly<Record<string, string>>;
  unidade: { readonly um: string; readonly varios: string; readonly genero: 'o' | 'a' };
  rotulos: Readonly<Record<A, string>>;
  explica: Readonly<Record<A, string>>;
  /** Texto do botão final, quando difere do rótulo. */
  confirmar?: Partial<Readonly<Record<A, string>>>;
  corpo?: (accao: A, ids: readonly string[]) => ReactNode;
  enviar: (dados: FormData) => Promise<void>;
}) {
  const base = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [marcados, setMarcados] = useState(0);
  const [accao, setAccao] = useState<A | null>(null);
  const [palavra, setPalavra] = useState('');
  const [escolhidos, setEscolhidos] = useState<readonly string[]>([]);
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
  const abrir = (a: A) => {
    setAccao(a);
    setPalavra('');
    setEscolhidos(ids ?? caixas().filter((c) => c.checked).map((c) => c.value));
    dialogo.current?.showModal();
  };
  // A página é a mesma depois da acção: fecha-se o diálogo e limpa-se a selecção.
  const tratar = async (dados: FormData) => {
    try {
      await enviar(dados);
    } finally {
      dialogo.current?.close();
      if (!ids) marcar(false);
    }
  };
  const perigo = accao === 'apagar' || accao === 'eliminar';

  return (
    <form id={form} action={tratar} className={ids ? undefined : 'sticky top-36 z-20 mb-4 lg:top-24'}>
      {Object.entries(campos).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <input type="hidden" name="accao" value={accao ?? ''} />
      {ids?.map((i) => <input key={i} type="hidden" name="ids" value={i} />)}

      <div className={ids ? 'flex flex-wrap gap-2' : 'admin-cartao flex flex-wrap items-center gap-2 rounded-[24px] border border-[color:var(--border)] p-3'}>
        {ids ? null : (
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => marcar(total === 0)}>
              {total === 0 ? `Seleccionar tod${unidade.genero}s` : 'Limpar selecção'}
            </Button>
            <p aria-live="polite" className="me-auto px-1 text-sm text-[color:var(--muted)]">
              {total === 0 ? `Marque ${unidade.genero}s ${unidade.varios} a tratar.` : `${total} seleccionad${unidade.genero}${total === 1 ? '' : 's'}`}
            </p>
          </>
        )}
        {accoes.map((a) => (
          <Button key={a} type="button" variant="outline" size="sm" disabled={total === 0} onClick={() => abrir(a)}>
            {rotulos[a]}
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
              {rotulos[accao]}: {total} {total === 1 ? unidade.um : unidade.varios}?
            </h2>
            <p className="mt-2 text-sm text-[color:var(--muted)]">{explica[accao]}</p>

            {corpo?.(accao, escolhidos)}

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
                {confirmar?.[accao] ?? rotulos[accao]}
              </BotaoEnviar>
            </div>
          </>
        ) : null}
      </dialog>
    </form>
  );
}
