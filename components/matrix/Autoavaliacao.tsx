'use client';

import { useEffect, useId, useState } from 'react';
import { Check, Copy, RotateCcw, Star } from 'lucide-react';
import type { Idioma } from '@/content/types';
import { DIMENSOES, TEXTO_AVALIACAO as T, tx } from '@/content/matrix';
import {
  CHAVE_ARMAZENAMENTO,
  ESTADO_VAZIO,
  MAX_PRIORIDADES,
  alternarPrioridade,
  definirNota,
  lerEstado,
  maisBaixas,
  media,
  resumoTexto,
  type EstadoAvaliacao,
} from '@/lib/matrix/avaliacao';
import { cn } from '@/lib/utils/cn';

const IDS = DIMENSOES.map((d) => d.id);

/**
 * MATRIX-03 — Autoavaliação de vida: dez dimensões de 1 a 10 e até três
 * prioridades. Guardada só no `localStorage` deste navegador; nada sai daqui.
 * Cada botão tem efeito real: classificar, marcar prioridade, copiar o resumo
 * e apagar tudo.
 */
export function Autoavaliacao({ idioma }: { idioma: Idioma }) {
  const [estado, setEstado] = useState<EstadoAvaliacao>(ESTADO_VAZIO);
  const [carregado, setCarregado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const base = useId();

  useEffect(() => {
    let lido = ESTADO_VAZIO;
    try {
      lido = lerEstado(localStorage.getItem(CHAVE_ARMAZENAMENTO), IDS);
    } catch {
      /* sem armazenamento (modo privado, bloqueado): começa do zero */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lido do navegador só depois de montar
    setEstado(lido);
    setCarregado(true);
  }, []);

  const guardar = (novo: EstadoAvaliacao) => {
    setEstado(novo);
    setAviso(null);
    try {
      localStorage.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(novo));
    } catch {
      /* sem armazenamento: o estado vive só nesta visita */
    }
  };

  const recomecar = () => {
    setEstado(ESTADO_VAZIO);
    setAviso(null);
    try {
      localStorage.removeItem(CHAVE_ARMAZENAMENTO);
    } catch {
      /* ignorado */
    }
  };

  const copiar = async () => {
    const texto = resumoTexto(
      estado,
      DIMENSOES.map((d) => ({ id: d.id, nome: tx(d.nome, idioma), accao: tx(d.primeiraAccao, idioma) })),
      {
        cabecalho: tx(T.resumoCabecalho, idioma),
        media: tx(T.media, idioma),
        prioridades: tx(T.prioridadesTitulo, idioma),
        primeiraAccao: tx(T.primeiraAccao, idioma),
      },
    );
    try {
      await navigator.clipboard.writeText(texto);
      setAviso(tx(T.copiado, idioma));
    } catch {
      setAviso(tx(T.semCopia, idioma));
    }
  };

  const m = media(estado);
  const baixas = maisBaixas(estado, IDS);
  const cheio = estado.prioridades.length >= MAX_PRIORIDADES;
  const classificadas = Object.keys(estado.notas).length;

  return (
    <div className="grid gap-12 lg:grid-cols-12" aria-busy={!carregado}>
      <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:col-span-7">
        {DIMENSOES.map((d, i) => {
          const nota = estado.notas[d.id];
          const prioridade = estado.prioridades.indexOf(d.id);
          const escolhida = prioridade >= 0;
          const idRotulo = `${base}-${d.id}`;
          return (
            <li key={d.id} className="border-t border-dashed border-[color:var(--hairline)] pt-4">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={idRotulo} className="font-display text-base font-semibold tracking-[-0.01em]">
                  <span className="numeral mr-2 text-sm text-[color:var(--muted)]">{String(i + 1).padStart(2, '0')}</span>
                  {tx(d.nome, idioma)}
                </label>
                <output
                  htmlFor={idRotulo}
                  className="numeral min-w-[3ch] text-right text-xl tabular-nums"
                  aria-live="polite"
                >
                  {nota ?? '—'}
                </output>
              </div>
              <input
                id={idRotulo}
                type="range"
                min={1}
                max={10}
                step={1}
                value={nota ?? 5}
                aria-valuetext={nota ? `${nota} / 10` : tx(T.escala, idioma)}
                onChange={(e) => guardar(definirNota(estado, d.id, Number(e.target.value)))}
                className={cn('mt-3 h-11 w-full cursor-pointer accent-[color:var(--color-signal-600)]', !nota && 'opacity-50')}
              />
              <button
                type="button"
                aria-pressed={escolhida}
                disabled={!escolhida && cheio}
                title={!escolhida && cheio ? tx(T.limite, idioma) : undefined}
                onClick={() => guardar(alternarPrioridade(estado, d.id))}
                className={cn(
                  'mt-1 inline-flex min-h-11 items-center gap-2 text-sm transition-colors',
                  'disabled:cursor-not-allowed disabled:opacity-40',
                  escolhida ? 'font-semibold text-[color:var(--on-surface)]' : 'text-[color:var(--muted)] hover:text-[color:var(--on-surface)]',
                )}
              >
                <Star className="size-4" aria-hidden fill={escolhida ? 'currentColor' : 'none'} />
                {escolhida
                  ? `${tx(T.prioridade, idioma)} ${prioridade + 1} · ${tx(T.tirarPrioridade, idioma)}`
                  : tx(T.marcarPrioridade, idioma)}
              </button>
            </li>
          );
        })}
      </ol>

      <aside className="lg:col-span-5" aria-label={tx(T.prioridadesTitulo, idioma)}>
        <div className="sticky top-24 border border-[color:var(--border)] bg-[color:var(--surface-raised)] p-6 sm:p-8">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="rule-label text-[color:var(--muted)]">{tx(T.media, idioma)}</p>
              <p className="numeral mt-2 text-[length:var(--text-numeral)] leading-none tabular-nums">
                {m ?? '—'}
              </p>
              <p className="mt-1 text-xs text-[color:var(--muted)]">{classificadas}/10</p>
            </div>
            <div>
              <p className="rule-label text-[color:var(--muted)]">{tx(T.maisBaixas, idioma)}</p>
              <ul className="mt-2 space-y-1 text-sm">
                {baixas.length === 0 ? (
                  <li className="text-[color:var(--muted)]">—</li>
                ) : (
                  baixas.map((id) => {
                    const d = DIMENSOES.find((x) => x.id === id)!;
                    return (
                      <li key={id} className="flex justify-between gap-2">
                        <span>{tx(d.nome, idioma)}</span>
                        <span className="tabular-nums">{estado.notas[id]}</span>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </div>

          <h3 className="font-display mt-8 border-t border-[color:var(--border)] pt-6 text-lg font-semibold tracking-[-0.01em]">
            {tx(T.prioridadesTitulo, idioma)} ({estado.prioridades.length}/{MAX_PRIORIDADES})
          </h3>
          {estado.prioridades.length === 0 ? (
            <p className="mt-3 text-sm text-[color:var(--muted)]">{tx(T.prioridadesVazio, idioma)}</p>
          ) : (
            <ol className="mt-4 space-y-5">
              {estado.prioridades.map((id, i) => {
                const d = DIMENSOES.find((x) => x.id === id)!;
                const nota = estado.notas[id];
                return (
                  <li key={id}>
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold">
                        {i + 1}. {tx(d.nome, idioma)}
                      </span>
                      <span className="text-xs text-[color:var(--muted)]">
                        {tx(T.distancia, idioma)}: {nota ? 10 - nota : '—'}
                      </span>
                    </p>
                    <p className="mt-1 text-sm">
                      <span className="text-[color:var(--muted)]">{tx(T.primeiraAccao, idioma)}: </span>
                      {tx(d.primeiraAccao, idioma)}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
          {cheio && <p className="mt-4 text-xs text-[color:var(--muted)]">{tx(T.limite, idioma)}</p>}

          <div className="mt-8 flex flex-wrap gap-3 border-t border-[color:var(--border)] pt-6">
            <button
              type="button"
              onClick={copiar}
              disabled={classificadas === 0}
              className="inline-flex min-h-11 items-center gap-2 bg-[color:var(--on-surface)] px-4 text-sm font-semibold text-[color:var(--surface)] disabled:opacity-40"
            >
              <Copy className="size-4" aria-hidden />
              {tx(T.copiar, idioma)}
            </button>
            <button
              type="button"
              onClick={recomecar}
              disabled={classificadas === 0 && estado.prioridades.length === 0}
              className="inline-flex min-h-11 items-center gap-2 border border-[color:var(--border)] px-4 text-sm disabled:opacity-40"
            >
              <RotateCcw className="size-4" aria-hidden />
              {tx(T.recomecar, idioma)}
            </button>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-[color:var(--muted)]" role="status">
            {aviso ?? (carregado && classificadas > 0 ? (
              <>
                <Check className="size-3.5" aria-hidden />
                {tx(T.guardado, idioma)}
              </>
            ) : null)}
          </p>
        </div>
      </aside>
    </div>
  );
}
