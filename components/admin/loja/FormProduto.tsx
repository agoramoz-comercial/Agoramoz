'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { guardarTextosProduto, type EstadoProduto } from '@/lib/admin/loja-actions';
import { CAMPOS_LISTA, CAMPOS_TEXTO, MAXIMO_PONTOS, type CampoLista, type CampoTexto, type ValoresProduto } from '@/lib/loja/conteudo';

const campo = 'w-full rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2.5 text-sm';
const TIPOS = [
  ['servico', 'Serviço (e-mail com ligação para marcar)'],
  ['skill', 'Ficheiro para descarregar'],
  ['pacote', 'Pacote de ficheiros'],
] as const;
const CORES = [
  ['azul', 'Azul'],
  ['verde', 'Verde'],
  ['amarelo', 'Amarelo'],
  ['tinta', 'Preto'],
] as const;

/** Textos de um produto, em português e inglês lado a lado. Sem `produto`, cria um novo. */
export function FormProduto({ produto, inicial }: { produto?: { id: string; revisao: number }; inicial: ValoresProduto }) {
  const [estado, accao] = useActionState<EstadoProduto, FormData>(guardarTextosProduto, null);
  const v = estado?.valores ?? inicial;

  const par = (nome: string, rotulo: string, linhas: number, max: number, obrigatorio: boolean, ajuda: string) => (
    <fieldset key={nome} className="border-t border-[color:var(--border)] pt-4">
      <legend className="sr-only">{rotulo}</legend>
      <p className="text-sm font-medium" aria-hidden>
        {rotulo}
        {ajuda ? <span className="font-normal text-[color:var(--muted)]"> · {ajuda}</span> : null}
      </p>
      <div className="mt-2 grid gap-3 lg:grid-cols-2">
        {(['pt', 'en'] as const).map((i) => (
          <label key={i} className="grid gap-1 text-xs text-[color:var(--muted)]">
            {i === 'pt' ? 'Português' : 'Inglês (vazio: mostra o português)'}
            <textarea
              name={`${nome}_${i}`}
              rows={linhas}
              maxLength={max}
              required={obrigatorio && i === 'pt'}
              defaultValue={v[`${nome}_${i}`] ?? ''}
              aria-label={`${rotulo} em ${i === 'pt' ? 'português' : 'inglês'}`}
              className={`${campo} text-[color:var(--on-surface)]`}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    // A chave volta a montar os campos com o que foi escrito: o React limpa o formulário depois da acção.
    <form action={accao} key={estado ? JSON.stringify(estado) : 'inicial'} className="grid max-w-5xl gap-6">
      {produto ? (
        <>
          <input type="hidden" name="produto" value={produto.id} />
          <input type="hidden" name="revisao" value={v.revisao ?? produto.revisao} />
        </>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">
          Nome
          <input name="nome" required minLength={2} maxLength={80} defaultValue={v.nome ?? ''} className={`${campo} min-h-11 font-normal`} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Cor do cartão
          <select name="cor" defaultValue={v.cor ?? 'azul'} className={`${campo} min-h-11 font-normal`}>
            {CORES.map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
        </label>
        {produto ? null : (
          <>
            <label className="grid gap-1 text-sm font-medium">
              O que se entrega
              <select name="tipo" defaultValue={v.tipo ?? 'servico'} className={`${campo} min-h-11 font-normal`}>
                {TIPOS.map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Preço (USD)
              <input name="preco" required inputMode="decimal" defaultValue={v.preco ?? ''} placeholder="97" className={`${campo} min-h-11 font-normal`} />
            </label>
          </>
        )}
      </div>

      {(['linha', 'resultado', 'descricao'] as CampoTexto[]).map((c) =>
        par(c, CAMPOS_TEXTO[c].rotulo, c === 'descricao' ? 6 : c === 'linha' ? 2 : 3, CAMPOS_TEXTO[c].max, CAMPOS_TEXTO[c].obrigatorio, CAMPOS_TEXTO[c].ajuda),
      )}
      {(Object.keys(CAMPOS_LISTA) as CampoLista[]).map((c) =>
        par(
          c,
          CAMPOS_LISTA[c].rotulo,
          5,
          3000,
          CAMPOS_LISTA[c].obrigatorio,
          `${CAMPOS_LISTA[c].obrigatorio ? '' : 'Opcional. '}Um ponto por linha, até ${MAXIMO_PONTOS}.`,
        ),
      )}
      {(['garantia', 'entrega', 'requisitos', 'urgencia'] as CampoTexto[]).map((c) =>
        par(c, CAMPOS_TEXTO[c].rotulo, 3, CAMPOS_TEXTO[c].max, CAMPOS_TEXTO[c].obrigatorio, CAMPOS_TEXTO[c].ajuda),
      )}

      {estado ? (
        <p role="alert" className="border border-[color:var(--color-signal-600)] px-4 py-3 text-sm text-[color:var(--color-signal-700)]">
          {estado.erro}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4 border-t border-[color:var(--border)] pt-5">
        <BotaoEnviar aEnviar="A guardar…">{produto ? 'Guardar textos' : 'Criar produto'}</BotaoEnviar>
        <Link href="/admin/loja" className="text-sm underline">
          Voltar sem guardar
        </Link>
      </div>
    </form>
  );
}
