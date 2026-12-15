import Link from 'next/link';
import type { ReactNode } from 'react';
import { produto } from '@/content/loja/catalogo';
import type { Relatorio } from '@/lib/diagnostico-completo/relatorio';
import { Imprimir } from './Imprimir';

const GRAD = 'linear-gradient(180deg,#020509 0%,#07121F 28%,#13304B 62%,#4F7A93 100%)';

function Pagina({ tom = 'branco', children, n, empresa }: { tom?: 'branco' | 'preto' | 'grad'; children: ReactNode; n?: number; empresa: string }) {
  const escuro = tom !== 'branco';
  return (
    <section
      className="relative mx-auto mb-8 flex min-h-[297mm] w-[210mm] max-w-full flex-col overflow-hidden px-[14mm] pb-[20mm] pt-[13mm] shadow-xl print:mb-0 print:shadow-none [break-after:page] last:[break-after:auto]"
      style={{ background: tom === 'grad' ? GRAD : tom === 'preto' ? '#080808' : '#fff', color: escuro ? '#EFEFED' : '#0B0B0C' }}
    >
      {children}
      {n !== undefined && (
        <div
          className={`absolute inset-x-[14mm] bottom-[8mm] flex justify-between text-[7pt] uppercase tracking-[0.16em] ${escuro ? 'text-white/60' : 'text-black/50'}`}
        >
          <span>AGORAMOZ · Diagnóstico Completo · {empresa}</span>
          <span>[ Pág. {String(n).padStart(2, '0')} ]</span>
        </div>
      )}
    </section>
  );
}

const Rotulo = ({ children }: { children: ReactNode }) => <p className="text-[7pt] font-medium uppercase tracking-[0.16em] opacity-60">{children}</p>;
const Titulo = ({ children }: { children: ReactNode }) => <h2 className="mt-3 text-[30pt] font-light leading-[0.98] tracking-[-0.04em]">{children}</h2>;

/** O documento do cliente (A4, pronto a guardar em PDF), gerado das respostas da entrevista. */
export function DocumentoDiagnostico({ r, id, produtoId }: { r: Relatorio; id: string; produtoId: string }) {
  const d = { id, produto_id: produtoId };
  const com90 = produtoId === 'diagnostico-90-dias';
  const tres = r.indicadores.slice(0, 3);
  let n = 1;

  return (
    <div className="bg-neutral-300 py-8 print:bg-white print:py-0">
      <style>{'@page{size:210mm 297mm;margin:0} body{-webkit-print-color-adjust:exact;print-color-adjust:exact}'}</style>
      <div className="mx-auto mb-6 flex w-[210mm] max-w-full items-center justify-between px-2 print:hidden">
        <Link className="text-sm underline" href={`/admin/diagnosticos-completos/${d.id}`}>
          ← Voltar à entrevista
        </Link>
        <Imprimir />
      </div>

      <Pagina tom="grad" empresa={r.empresa}>
        <div className="flex justify-between text-[7pt] uppercase tracking-[0.16em] text-white/70">
          <span className="font-semibold text-white">AGORAMOZ</span>
          <span>{produto(d.produto_id)?.nome ?? 'Diagnóstico Completo ZABATAINA'}</span>
          <span className="rounded-full border border-white/60 px-2">Confidencial</span>
        </div>
        <div className="flex-1" />
        <Rotulo>Diagnóstico Completo · Método ZABATAINA</Rotulo>
        <h1 className="mt-4 text-[54pt] font-light leading-[0.93] tracking-[-0.045em]">{r.empresa}</h1>
        <p className="mt-6 max-w-[140mm] text-[13pt] text-white/85">{r.conclusao}</p>
        <div className="mt-14 grid grid-cols-3 gap-6 border-t border-white/20 pt-4 text-[8pt]">
          <div>
            <Rotulo>Preparado por</Rotulo>AGORAMOZ
          </div>
          <div>
            <Rotulo>Data</Rotulo>
            {r.data}
          </div>
          <div>
            <Rotulo>Confiança do diagnóstico</Rotulo>
            {r.confianca}
          </div>
        </div>
        <p className="mt-6 text-[7pt] text-white/60">comercial@agoramoz.com · +258 82 478 0097 · Maputo, Moçambique</p>
      </Pagina>

      <Pagina empresa={r.empresa} n={++n}>
        <Rotulo>01 — Resumo executivo</Rotulo>
        <Titulo>{r.gargalo ? `O gargalo está em ${r.gargalo.toLowerCase()}.` : 'Resumo do diagnóstico'}</Titulo>
        <p className="mt-6 max-w-[150mm] text-[10pt] leading-relaxed">{r.conclusao}</p>
        <div className="mt-10 grid grid-cols-3 gap-4">
          {tres.map((i) => (
            <div key={i.rotulo} className="border-t border-black/15 pt-3">
              <p className="text-[24pt] font-light tracking-[-0.03em]">{i.valor}</p>
              <p className="text-[8pt]">{i.rotulo}</p>
              <p className="text-[6.5pt] uppercase tracking-[0.14em] opacity-50">[{i.etiqueta}]</p>
            </div>
          ))}
          {tres.length === 0 && <p className="col-span-3 text-[9pt] opacity-60">Sem números declarados na entrevista.</p>}
        </div>
        <div className="flex-1" />
        <div className="rounded bg-[#0B0B0C] p-6 text-white">
          <Rotulo>Decisão pedida</Rotulo>
          <p className="mt-2 text-[11pt]">
            {r.decisoes.length
              ? `Aprovar as ${r.decisoes.length} decisão(ões) prioritária(s) e o plano de 90 dias da secção 04.`
              : 'Definir as decisões prioritárias numa sessão de seguimento.'}
          </p>
        </div>
      </Pagina>

      <Pagina empresa={r.empresa} n={++n}>
        <Rotulo>02 — Onde está a empresa</Rotulo>
        <Titulo>Perfil e base</Titulo>
        <dl className="mt-8 grid gap-0 text-[8.6pt]">
          {r.perfil.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[45mm_1fr] gap-4 border-t border-black/10 py-2.5">
              <dt className="opacity-60">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <table className="mt-8 w-full text-[8pt]">
          <tbody>
            {r.indicadores.map((i) => (
              <tr key={i.rotulo} className="border-t border-black/10">
                <td className="py-2">{i.rotulo}</td>
                <td className="py-2 text-right tabular-nums">{i.valor}</td>
                <td className="w-28 py-2 text-right text-[6.5pt] uppercase tracking-[0.12em] opacity-50">{i.etiqueta}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-10">
          <Rotulo>Avaliação das 8 áreas (1 a 5)</Rotulo>
          <div className="mt-3 grid gap-2">
            {r.notas.map((a) => (
              <div key={a.area} className="grid grid-cols-[40mm_1fr_10mm] items-center gap-3 text-[8pt]">
                <span>{a.area}</span>
                <span className="h-2.5 bg-black/5">
                  <span
                    className="block h-full"
                    style={{
                      width: `${((a.nota ?? 0) / 5) * 100}%`,
                      background: a.area === r.gargalo ? '#FF3300' : 'linear-gradient(90deg,#0B0B0C,#1C3A57,#7FA5BE)',
                    }}
                  />
                </span>
                <span className="text-right tabular-nums">{a.nota ?? '—'}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[6.5pt] opacity-50">Fonte: avaliação da equipa AGORAMOZ na entrevista [AVALIAÇÃO]. A vermelho, o gargalo.</p>
        </div>
      </Pagina>

      <Pagina tom="preto" empresa={r.empresa} n={++n}>
        <Rotulo>03 — A meta cabe na empresa?</Rotulo>
        <Titulo>{r.viabilidade ? `Veredicto: ${r.viabilidade.veredicto}` : 'Viabilidade por calcular'}</Titulo>
        {r.viabilidade?.razao && <p className="mt-4 text-[11pt] text-white/85">Porquê: {r.viabilidade.razao}.</p>}
        {r.viabilidade ? (
          <ol className="mt-8 grid gap-2 font-mono text-[8pt] text-white/85">
            {r.viabilidade.linhas.map((l) => (
              <li key={l} className="border-t border-white/15 pt-2">
                {l}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-6 text-[9pt] text-white/70">
            Faltam a meta, o valor médio por venda e as taxas de qualificação e fecho para calcular a engenharia reversa.
          </p>
        )}
        {r.equilibrio && (
          <div className="mt-10">
            <Rotulo>Ponto de equilíbrio [CALCULADO]</Rotulo>
            <ol className="mt-3 grid gap-2 font-mono text-[8pt] text-white/85">
              {r.equilibrio.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ol>
          </div>
        )}
        <div className="flex-1" />
        <div className="mt-10">
          <Rotulo>Sinais de alarme (ZABATAINA M03 §009)</Rotulo>
          <ul className="mt-3 grid gap-2 text-[9pt]">
            {r.alarmes.map((a) => (
              <li key={a} className="flex gap-2">
                <span className="text-[#FF3300]">●</span> {a}
              </li>
            ))}
            {r.alarmes.length === 0 && <li className="text-white/70">Nenhum sinal de alarme nas respostas dadas.</li>}
          </ul>
        </div>
      </Pagina>

      <Pagina tom="grad" empresa={r.empresa} n={++n}>
        <Rotulo>04 — O que fazer primeiro</Rotulo>
        <Titulo>As decisões e o plano de 90 dias</Titulo>
        <div className="mt-8 grid gap-0">
          {r.decisoes.map((x, i) => (
            <div key={x.decisao} className="grid grid-cols-[12mm_1fr_45mm] gap-4 border-t border-white/20 py-4 text-[9pt]">
              <span className="text-[7pt] opacity-60">[0{i + 1}]</span>
              <span className="text-[12pt] font-light leading-snug">{x.decisao}</span>
              <span className="text-[8pt] text-white/80">
                {x.responsavel}
                <br />
                <span className="opacity-70">{x.indicador}</span>
              </span>
            </div>
          ))}
          {r.decisoes.length === 0 && <p className="text-[9pt] text-white/70">As decisões ficaram por definir na entrevista.</p>}
        </div>
        <div className="flex-1" />
        <div className="mt-8 grid grid-cols-3 gap-3">
          {r.plano.map((p) => (
            <div key={p.fase} className="rounded border border-white/25 p-4 text-[8.6pt]">
              <Rotulo>{p.fase}</Rotulo>
              <p className="mt-2">{p.foco}</p>
            </div>
          ))}
        </div>
        {com90 && (
          <p className="mt-6 text-[8.6pt] text-white/85">
            Acompanhamento incluído: sessões mensais nos dias 30, 60 e 90 para medir os indicadores e rever o plano (revisão de prioridades ao dia 45).
          </p>
        )}
      </Pagina>

      <Pagina empresa={r.empresa} n={++n}>
        <Rotulo>05 — O que ouvimos</Rotulo>
        <Titulo>Notas da entrevista</Titulo>
        <dl className="mt-8 text-[8.6pt]">
          {r.notasChamada.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[45mm_1fr] gap-4 border-t border-black/10 py-3">
              <dt className="opacity-60">{k}</dt>
              <dd className="whitespace-pre-line">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex-1" />
        <div className="mt-10 border-t border-black/15 pt-4 text-[8pt]">
          <Rotulo>Método, fontes e lacunas</Rotulo>
          <p className="mt-2">
            [DECLARADO] = dito pelo cliente na entrevista; [CALCULADO] = fórmula ZABATAINA sobre esses números; [AVALIAÇÃO] = juízo da equipa AGORAMOZ.
            Confiança {r.confianca.toLowerCase()}: depende de quantos dados da base mínima (M03 §006) foram respondidos.
          </p>
          {r.lacunas.length > 0 && <p className="mt-2">Por apurar: {r.lacunas.join(' · ')}.</p>}
          <p className="mt-4 opacity-60">AGORAMOZ · comercial@agoramoz.com · +258 82 478 0097 · Maputo, Moçambique</p>
        </div>
      </Pagina>
    </div>
  );
}
