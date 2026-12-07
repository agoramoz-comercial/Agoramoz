'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { inputClass } from '@/components/form/Field';
import { MOEDAS, valor, type Proposta } from '@/lib/propostas/modelo';
import { PAISES, PROCESSOS, type Dossier, type PedidoProposta } from '@/lib/propostas/ia/gerar';
import type { RespostaGerar } from '@/lib/propostas/ia/motor';
import type { OportunidadeOpcao } from '@/lib/propostas/leitura';
import { CHAVE_RASCUNHO, EditorProposta } from './EditorProposta';

const ROTULO_ETIQUETA: Readonly<Record<string, string>> = {
  VERIFIED: 'Verificado',
  ESTIMATE: 'Estimativa',
  ASSUMPTION: 'Pressuposto',
  UNKNOWN: 'Por saber',
  NAO_CONFIRMADO: 'Citação não encontrada',
};
const ROTULO_CENARIO = { conservador: 'Conservador', provavel: 'Provável', otimista: 'Optimista' } as const;

const vazio: Record<keyof PedidoProposta, string> = {
  empresa: '',
  website: '',
  contacto: '',
  cargo: '',
  pais: 'Moçambique',
  moeda: 'MZN',
  notas: '',
  setor: '',
  funcionarios: '',
  prazo: '',
  decisor: '',
  processo: 'directo',
  investimento: '',
  precoEssencial: '',
  precoCompleta: '',
  custoInterno: '',
};

/** «1 200 000», «1.200.000» ou «1200000» → 1200000; vazio → null. */
function numero(x: string): number | null {
  const t = x.replace(/[\s  .]/g, '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

export function CriadorPropostaIA({
  gerar,
  motorLigado,
  hoje,
  oportunidades,
}: {
  gerar: (entrada: unknown) => Promise<RespostaGerar>;
  motorLigado: boolean;
  hoje: string;
  /** `null` sem a 0020: o editor trabalha só no separador. */
  oportunidades: readonly OportunidadeOpcao[] | null;
}) {
  const [f, setF] = useState(vazio);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const [feito, setFeito] = useState<{ proposta: Proposta; dossier: Dossier; n: number } | null>(null);

  const campo = (k: keyof PedidoProposta) => ({
    id: `ia-${k}`,
    name: k,
    value: f[k],
    onChange: (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value })),
  });

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const precos = {
      investimento: numero(f.investimento),
      precoEssencial: numero(f.precoEssencial),
      precoCompleta: numero(f.precoCompleta),
      custoInterno: numero(f.custoInterno),
    };
    if (Object.values(precos).some((v) => Number.isNaN(v))) {
      setErro('Os valores têm de ser números (ex.: 1 200 000).');
      return;
    }
    iniciar(async () => {
      const r = await gerar({ ...f, ...precos });
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      // O editor repõe o rascunho deste separador se for diferente do inicial:
      // escrever lá a proposta gerada impede que um rascunho antigo a substitua.
      for (const chave of [`${CHAVE_RASCUNHO}:nova:0`, `${CHAVE_RASCUNHO}:local:0`]) {
        try {
          sessionStorage.setItem(chave, JSON.stringify(r.proposta));
        } catch {
          /* sem armazenamento: o editor começa na mesma com a proposta gerada */
        }
      }
      setFeito((x) => ({ proposta: r.proposta, dossier: r.dossier, n: (x?.n ?? 0) + 1 }));
      requestAnimationFrame(() => document.getElementById('ia-resultado')?.scrollIntoView({ behavior: 'smooth' }));
    });
  }

  return (
    <div className="space-y-10">
      {!motorLigado && (
        <p role="status" className="border border-[color:var(--border)] px-4 py-3 text-sm print:hidden">
          O motor das propostas ainda não está ligado. Os passos estão em docs/PROPOSTAS-IA.md: na Vercel, <code>PROPOSTAS_ENGINE=nvidia</code>{' '}
          e <code>NVIDIA_API_KEY</code> (build.nvidia.com), ou <code>PROPOSTAS_ENGINE=base44</code> com a função{' '}
          <code>agoramoz_llm</code> da app AGORAMOZ Proposal Engine.
        </p>
      )}

      <form onSubmit={enviar} className="grid gap-6 print:hidden" aria-labelledby="ia-onboarding">
        <h2 id="ia-onboarding" className="text-base font-medium">
          1. O essencial (2 minutos)
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Empresa do cliente *" para="ia-empresa">
            <input {...campo('empresa')} required className={inputClass} autoComplete="off" />
          </Campo>
          <Campo rotulo="Website" para="ia-website" ajuda="A IA lê a página inicial e até 5 páginas internas.">
            <input {...campo('website')} className={inputClass} placeholder="empresa.co.mz" inputMode="url" autoComplete="off" />
          </Campo>
          <Campo rotulo="Contacto" para="ia-contacto">
            <input {...campo('contacto')} className={inputClass} autoComplete="off" />
          </Campo>
          <Campo rotulo="Cargo" para="ia-cargo">
            <input {...campo('cargo')} className={inputClass} autoComplete="off" />
          </Campo>
          <Campo rotulo="País" para="ia-pais">
            <select {...campo('pais')} className={inputClass}>
              {PAISES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Moeda" para="ia-moeda">
            <select {...campo('moeda')} className={inputClass}>
              {MOEDAS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Campo>
        </div>
        <Campo
          rotulo="O que o cliente precisa *"
          para="ia-notas"
          ajuda="Duas frases bastam. Pode colar as notas da reunião, um e-mail ou a transcrição: quanto mais concreto, melhor o diagnóstico."
        >
          <textarea {...campo('notas')} required minLength={40} rows={6} className={inputClass} />
        </Campo>

        <h2 className="text-base font-medium">2. Preço (só a equipa fixa preços)</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Campo rotulo={`Investimento recomendado (${f.moeda})`} para="ia-investimento" ajuda="Sem ele, a proposta sai sem preços.">
            <input {...campo('investimento')} className={inputClass} inputMode="decimal" />
          </Campo>
          <Campo rotulo="Opção Essencial" para="ia-precoEssencial" ajuda="Opcional.">
            <input {...campo('precoEssencial')} className={inputClass} inputMode="decimal" />
          </Campo>
          <Campo rotulo="Opção Completa" para="ia-precoCompleta" ajuda="Opcional.">
            <input {...campo('precoCompleta')} className={inputClass} inputMode="decimal" />
          </Campo>
          <Campo rotulo="Custo interno" para="ia-custoInterno" ajuda="Para a margem; nunca vai para o papel.">
            <input {...campo('custoInterno')} className={inputClass} inputMode="decimal" />
          </Campo>
        </div>

        <details className="border border-[color:var(--border)] px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium">3. Se souber (opcional)</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Setor" para="ia-setor">
              <input {...campo('setor')} className={inputClass} />
            </Campo>
            <Campo rotulo="Funcionários" para="ia-funcionarios">
              <input {...campo('funcionarios')} className={inputClass} />
            </Campo>
            <Campo rotulo="Prazo para decidir ou começar" para="ia-prazo">
              <input {...campo('prazo')} className={inputClass} />
            </Campo>
            <Campo rotulo="Quem decide" para="ia-decisor">
              <input {...campo('decisor')} className={inputClass} />
            </Campo>
            <Campo rotulo="Processo de compra" para="ia-processo">
              <select {...campo('processo')} className={inputClass}>
                {PROCESSOS.map((p) => (
                  <option key={p} value={p}>
                    {{ directo: 'Directo', concurso: 'Concurso', banco: 'Banco', multinacional: 'Multinacional', governo: 'Governo' }[p]}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
        </details>

        {erro && (
          <p role="alert" className="border border-[color:var(--color-signal-700)] px-4 py-3 text-sm">
            {erro}
          </p>
        )}
        <div>
          <button
            type="submit"
            disabled={pendente || !motorLigado}
            className="inline-flex min-h-11 items-center gap-2 rounded-[--radius-xs] bg-[color:var(--color-signal-600)] px-5 text-sm font-medium text-white disabled:opacity-50"
          >
            <Sparkles aria-hidden className="size-4" />
            {pendente ? 'A ler o website e a escrever… (até 2 minutos)' : feito ? 'Gerar de novo' : 'Gerar proposta'}
          </button>
        </div>
      </form>

      {feito && (
        <section id="ia-resultado" aria-labelledby="ia-dossier" className="space-y-10">
          <DossierVista d={feito.dossier} moeda={feito.proposta.moeda} investimento={feito.proposta.fases.reduce((s, x) => s + x.valor, 0)} />
          <EditorProposta
            key={feito.n}
            hoje={hoje}
            inicial={feito.proposta}
            base={
              oportunidades
                ? { id: null, revisao: null, versao: null, dealId: null, oportunidades, textoColado: null, fechada: false }
                : undefined
            }
          />
        </section>
      )}
    </div>
  );
}

function Campo({ rotulo, para, ajuda, children }: { rotulo: string; para: string; ajuda?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={para} className="text-sm font-medium">
        {rotulo}
      </label>
      {children}
      {ajuda && <p className="text-xs text-[color:var(--muted)]">{ajuda}</p>}
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="border-t border-[color:var(--border)] pt-4">
      <h3 className="mb-3 text-sm font-medium">{titulo}</h3>
      {children}
    </div>
  );
}

function DossierVista({ d, moeda, investimento }: { d: Dossier; moeda: Proposta['moeda']; investimento: number }) {
  return (
    <div className="space-y-6 print:hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="ia-dossier" className="text-base font-medium">
          Dossier da IA (interno, não vai para o papel)
        </h2>
        <p className="text-sm">
          Probabilidade de fecho: <strong className="text-lg tabular-nums">{Math.round(d.score.valor)}/100</strong>
        </p>
      </div>

      {d.avisos.length > 0 && (
        <ul role="status" className="space-y-1 border border-[color:var(--border)] bg-[color:var(--surface-raised)] px-4 py-3 text-sm">
          {d.avisos.map((a) => (
            <li key={a}>• {a}</li>
          ))}
        </ul>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Bloco titulo="Antes de enviar: o que mais subiria a probabilidade">
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {d.score.melhorias.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ol>
          {d.score.fatores.length > 0 && <p className="mt-2 text-xs text-[color:var(--muted)]">Factores: {d.score.fatores.join(' · ')}</p>}
        </Bloco>
        <Bloco titulo="Perguntas ao cliente">
          {d.perguntas.length ? (
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {d.perguntas.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
          ) : (
            <p className="text-sm">Nenhuma.</p>
          )}
        </Bloco>
      </div>

      <Bloco titulo={`Grand Slam Offer: ${d.oferta.nome}`}>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {(
            [
              ['Resultado de sonho', d.oferta.sonho],
              ['Probabilidade de sucesso', d.oferta.probabilidade],
              ['Tempo até ao resultado', d.oferta.tempo],
              ['Esforço do cliente', d.oferta.esforco],
              ['Garantia', d.oferta.garantia],
              ['Urgência', d.oferta.urgencia],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs uppercase tracking-wider text-[color:var(--muted)]">{k}</dt>
              <dd>{v || '—'}</dd>
            </div>
          ))}
        </dl>
      </Bloco>

      <Bloco titulo="Diagnóstico">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-[color:var(--muted)]">
              <tr>
                <th className="py-1 pr-3 font-normal">Prioridade</th>
                <th className="py-1 pr-3 font-normal">Problema</th>
                <th className="py-1 pr-3 font-normal">Impacto</th>
                <th className="py-1 font-normal">Recomendação</th>
              </tr>
            </thead>
            <tbody>
              {d.diagnostico.map((x) => (
                <tr key={x.problema} className="border-t border-[color:var(--border)] align-top">
                  <td className="py-2 pr-3">{x.prioridade}</td>
                  <td className="py-2 pr-3">{x.problema}</td>
                  <td className="py-2 pr-3">{x.impacto}</td>
                  <td className="py-2">{x.recomendacao}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {d.custosOcultos.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {d.custosOcultos.map((c) => (
              <li key={c.titulo}>
                <strong>{c.titulo}:</strong> {c.texto}
              </li>
            ))}
          </ul>
        )}
      </Bloco>

      <Bloco titulo="ROI (calculado aqui; a carta usa só o cenário conservador)">
        {d.roi.beneficios.length === 0 ? (
          <p className="text-sm">A IA não encontrou base para estimar benefícios.</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {d.roi.cenarios.map((c) => (
                <div key={c.cenario} className="border border-[color:var(--border)] px-3 py-2 text-sm">
                  <p className="text-xs uppercase tracking-wider text-[color:var(--muted)]">{ROTULO_CENARIO[c.cenario]}</p>
                  <p className="tabular-nums">{valor(c.retornoAnual, moeda)} / ano</p>
                  <p className="tabular-nums">
                    ROI {c.roi === null ? '—' : `${Math.round(c.roi * 100)}%`} · payback {c.paybackMeses === null ? '—' : `${c.paybackMeses} meses`}
                  </p>
                </div>
              ))}
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {d.roi.beneficios.map((b) => (
                <li key={b.descricao}>
                  <span className="text-xs">[{ROTULO_ETIQUETA[b.etiqueta]}]</span> {b.descricao}: <code className="text-xs">{b.formula}</code>
                </li>
              ))}
            </ul>
            {investimento === 0 && <p className="mt-2 text-xs">Sem investimento indicado, o ROI e o payback ficam por calcular.</p>}
          </>
        )}
      </Bloco>

      <Bloco titulo="Fontes e factos usados">
        {d.paginas.length > 0 && (
          <ul className="mb-3 space-y-1 text-sm">
            {d.paginas.map((p) => (
              <li key={p.url}>
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline">
                  {p.titulo || p.url}
                </a>
              </li>
            ))}
          </ul>
        )}
        {d.falhasLeitura.length > 0 && <p className="mb-3 text-xs text-[color:var(--muted)]">Não lidas: {d.falhasLeitura.join(' ')}</p>}
        <ul className="space-y-2 text-sm">
          {d.afirmacoes.map((a, i) => (
            <li key={i}>
              <span className={a.etiqueta === 'NAO_CONFIRMADO' ? 'font-medium text-[color:var(--color-signal-700)]' : 'text-xs'}>
                [{ROTULO_ETIQUETA[a.etiqueta]}]
              </span>{' '}
              {a.texto}
              {a.citacao && <span className="block text-xs text-[color:var(--muted)]">«{a.citacao}» — {a.fonte || 'sem fonte'}</span>}
            </li>
          ))}
        </ul>
      </Bloco>
    </div>
  );
}
