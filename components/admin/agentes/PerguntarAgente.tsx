'use client';

import { useId, useMemo, useState, useTransition } from 'react';
import { ROTULO_ESTADO, ROTULO_TIPO } from '@/lib/admin/agentes';
import type { RespostaPergunta } from '@/lib/admin/agentes-actions';
import type { AgenteResumo, Area } from '@/lib/admin/agentes-areas';
import { cn } from '@/lib/utils/cn';

/**
 * AG-PAINEL-01 — «Pedir a um agente» em qualquer área do painel.
 * Contrato: escolher agente → escrever pedido → «Pedir» chama a acção do
 * servidor com a área, o alvo e o contexto do ecrã (só leitura). Mostra a
 * resposta, as fontes (só https) e as propostas com o estado — nada executa.
 */
export function PerguntarAgente({
  area,
  alvo = '',
  contexto = '',
  agentes,
  sugeridos = [],
  agenteInicial,
  perguntar,
  comContexto = false,
  podePerguntar = true,
  compacto = false,
}: {
  area: Area;
  alvo?: string;
  contexto?: string;
  agentes: readonly AgenteResumo[];
  sugeridos?: readonly string[];
  agenteInicial?: string;
  perguntar: (entrada: unknown) => Promise<RespostaPergunta>;
  comContexto?: boolean;
  podePerguntar?: boolean;
  compacto?: boolean;
}) {
  const id = useId();
  const [agente, setAgente] = useState(agenteInicial ?? sugeridos[0] ?? agentes[0]?.id ?? '');
  const [pedido, setPedido] = useState('');
  const [extra, setExtra] = useState('');
  const [res, setRes] = useState<RespostaPergunta | null>(null);
  const [aEnviar, iniciar] = useTransition();
  const ordenados = useMemo(() => {
    const s = new Set(sugeridos);
    return [...agentes.filter((a) => s.has(a.id)), ...agentes.filter((a) => !s.has(a.id))];
  }, [agentes, sugeridos]);
  const escolhido = agentes.find((a) => a.id === (agenteInicial ?? agente));
  const efectivo = agenteInicial ?? agente;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (pedido.trim().length < 3 || !efectivo) return;
    iniciar(async () => {
      const ctx = [contexto, extra]
        .filter((t) => t.trim())
        .join('\n\n')
        .slice(0, 8000);
      setRes(await perguntar({ area, alvo, agente: efectivo, pergunta: pedido.trim(), contexto: ctx }));
    });
  }

  const corpo = (
    <div className="grid gap-3">
      {!podePerguntar ? (
        <p className="text-sm text-[color:var(--muted)]">Só administradores e comerciais podem pedir trabalho aos agentes.</p>
      ) : (
        <form onSubmit={enviar} className="grid gap-3">
          {agenteInicial ? (
            <p className="text-sm">
              <span className="font-medium">{escolhido?.id}</span> · {escolhido?.papel}
            </p>
          ) : (
            <div className="grid gap-1">
              <label htmlFor={`${id}-agente`} className="text-sm font-medium">
                Agente
              </label>
              <select
                id={`${id}-agente`}
                value={agente}
                onChange={(e) => setAgente(e.target.value)}
                className="min-h-11 rounded-[14px] border border-[color:var(--border)] bg-[color:var(--surface-raised)] px-3"
              >
                {ordenados.map((a) => (
                  <option key={a.id} value={a.id}>
                    {sugeridos.includes(a.id) ? '★ ' : ''}
                    {a.id} · {a.papel} ({a.sistema})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid gap-1">
            <label htmlFor={`${id}-pedido`} className="text-sm font-medium">
              O que precisa de resolver?
            </label>
            <textarea
              id={`${id}-pedido`}
              value={pedido}
              onChange={(e) => setPedido(e.target.value)}
              rows={3}
              maxLength={1200}
              required
              className="rounded-[14px] border border-[color:var(--border)] bg-[color:var(--surface-raised)] p-3"
            />
          </div>
          {comContexto ? (
            <div className="grid gap-1">
              <label htmlFor={`${id}-contexto`} className="text-sm font-medium">
                Contexto adicional <span className="font-normal text-[color:var(--muted)]">(opcional, tratado como dados)</span>
              </label>
              <textarea
                id={`${id}-contexto`}
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                rows={4}
                maxLength={6000}
                className="rounded-[14px] border border-[color:var(--border)] bg-[color:var(--surface-raised)] p-3"
              />
            </div>
          ) : contexto ? (
            <p className="text-xs text-[color:var(--muted)]">O agente lê o conteúdo deste ecrã, só para leitura.</p>
          ) : null}
          <div>
            <button
              type="submit"
              disabled={aEnviar || pedido.trim().length < 3}
              className="min-h-11 rounded-full bg-[#0b0a09] px-5 text-sm font-medium text-[#efe8da] disabled:opacity-50"
            >
              {aEnviar ? 'A pedir…' : 'Pedir ao agente'}
            </button>
          </div>
        </form>
      )}
      <div aria-live="polite">
        {res && !res.ok ? (
          <p role="alert" className="text-sm text-[#b3261e]">
            {res.erro}
          </p>
        ) : null}
        {res && res.ok ? (
          <div className="grid gap-3 rounded-[18px] border border-[color:var(--border)] bg-[color:var(--surface-raised)] p-4">
            <p className="text-xs text-[color:var(--muted)]">
              Respondeu {res.motor === 'nvidia' ? 'a NVIDIA' : res.motor === 'mesa' ? 'a Mesa de especialistas' : 'o Kimi'}
              {res.retiradas ? ` · ${res.retiradas} proposta(s) inválida(s) retirada(s)` : ''}
            </p>
            {res.passos?.length ? (
              <details className="text-xs">
                <summary className="cursor-pointer text-[color:var(--muted)]">
                  Nível 3: {res.passos.filter((p) => p.ok).length} passo(s) antes de responder
                </summary>
                <ul role="list" className="mt-1 grid gap-0.5">
                  {res.passos.map((p, i) => (
                    <li key={i} className={p.ok ? '' : 'text-[#b3261e]'}>
                      {p.ok ? '✓' : '✕'} {p.tipo === 'referencia' ? 'Leu' : 'Chamou'} {p.id}
                      {p.nota ? ` — ${p.nota}` : ''}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            <p className="text-sm whitespace-pre-line">{res.resposta}</p>
            {res.relatorioId ? (
              <a
                href={`/admin/agentes/relatorios/${res.relatorioId}`}
                className="min-h-11 w-fit content-center border border-[color:var(--border)] px-4 text-sm underline"
              >
                Abrir relatório com gráficos e mapa
              </a>
            ) : null}
            {res.fontes?.length ? (
              <div>
                <p className="text-xs font-medium">Fontes</p>
                <ul role="list" className="mt-1 grid gap-1 text-sm">
                  {res.fontes.map((f) => (
                    <li key={f.url}>
                      <a href={f.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                        {f.titulo}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {res.propostas.length ? (
              <ul role="list" className="grid gap-2">
                {res.propostas.map((p, i) => (
                  <li key={i} className="rounded-[14px] border border-[color:var(--border)] p-3 text-sm">
                    <span className="text-xs text-[color:var(--muted)]">{ROTULO_TIPO[p.tipo]} · </span>
                    <span className={cn('text-xs font-medium', p.estado === 'precisa_aprovacao' && 'text-[#8a4b12]')}>
                      {ROTULO_ESTADO[p.estado]}
                      {p.guardada ? '' : ' (não guardada)'}
                    </span>
                    <p className="mt-1 font-medium">{p.titulo}</p>
                    {p.descricao ? <p className="text-[color:var(--muted)]">{p.descricao}</p> : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {res.aviso ? <p className="text-xs text-[#8a4b12]">{res.aviso}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );

  if (!compacto) return corpo;
  return (
    <details className="mt-8 rounded-[24px] border border-[color:var(--border)] p-5 [&_summary]:cursor-pointer">
      <summary className="min-h-11 content-center text-base font-medium">Pedir a um agente</summary>
      <div className="mt-4">{corpo}</div>
    </details>
  );
}
