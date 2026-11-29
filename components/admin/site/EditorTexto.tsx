'use client';

import { useId, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { guardarTextoSite } from '@/lib/site/site-actions';
import { BLOCOS_SITE, type ChaveSite, type LinguaSite, type ValorSite } from '@/lib/site/campos';

interface Versao {
  versao: number;
  publicado: boolean;
  valor: ValorSite;
}

/**
 * Editor de um bloco de texto do site. Campos vazios = texto do código.
 * «Guardar rascunho» cria uma versão não publicada; «Publicar» cria e publica
 * (renova a página); «Repor» carrega uma versão anterior nos campos.
 */
export function EditorTexto({
  chave,
  lingua,
  padrao,
  versoes,
}: {
  chave: ChaveSite;
  lingua: LinguaSite;
  padrao: ValorSite;
  versoes: readonly Versao[];
}) {
  const id = useId();
  const bloco = BLOCOS_SITE[chave];
  const campos = bloco.campos as Record<string, { rotulo: string; max: number; longo?: boolean }>;
  const [valor, setValor] = useState<ValorSite>(versoes[0]?.valor ?? {});
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [aCorrer, iniciar] = useTransition();
  const router = useRouter();

  const guardar = (publicar: boolean) =>
    iniciar(async () => {
      const r = await guardarTextoSite({ chave, lingua, valor, publicar });
      setMsg(r.ok ? { ok: true, texto: publicar ? `Publicado (versão ${r.versao}).` : `Rascunho guardado (versão ${r.versao}).` } : { ok: false, texto: r.erro });
      if (r.ok) router.refresh();
    });

  const ver = (k: string) => valor[k] || padrao[k] || '';

  return (
    <section aria-labelledby={`${id}-t`} className="admin-cartao grid gap-6 border border-[color:var(--border)] p-6 lg:grid-cols-2">
      <div>
        <h2 id={`${id}-t`} className="text-lg font-medium">
          {bloco.titulo} · {lingua.toUpperCase()}
        </h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">Deixe um campo vazio para usar o texto actual do site.</p>
        <div className="mt-4 grid gap-4">
          {Object.entries(campos).map(([k, def]) => (
            <div key={k}>
              <label htmlFor={`${id}-${k}`} className="block text-sm font-medium">
                {def.rotulo} <span className="font-normal text-[color:var(--muted)]">({(valor[k] ?? '').length}/{def.max})</span>
              </label>
              {def.longo ? (
                <textarea id={`${id}-${k}`} rows={4} maxLength={def.max} placeholder={padrao[k]} value={valor[k] ?? ''} onChange={(e) => setValor({ ...valor, [k]: e.target.value })} className="mt-1 w-full border border-[color:var(--border)] bg-transparent px-3 py-2" />
              ) : (
                <input id={`${id}-${k}`} maxLength={def.max} placeholder={padrao[k]} value={valor[k] ?? ''} onChange={(e) => setValor({ ...valor, [k]: e.target.value })} className="mt-1 w-full border border-[color:var(--border)] bg-transparent px-3 py-2" />
              )}
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" disabled={aCorrer} onClick={() => guardar(false)} className="min-h-11 rounded-full border border-[color:var(--border)] px-4">
            Guardar rascunho
          </button>
          <button type="button" disabled={aCorrer} onClick={() => guardar(true)} className="min-h-11 rounded-full bg-[color:var(--on-surface)] px-4 text-[color:var(--surface)]">
            {aCorrer ? 'A guardar…' : 'Publicar'}
          </button>
        </div>
        {msg && (
          <p role={msg.ok ? 'status' : 'alert'} className={`mt-3 text-sm ${msg.ok ? '' : 'text-[#9b1c1c]'}`}>
            {msg.texto}
          </p>
        )}
        {versoes.length > 0 && (
          <details className="mt-5 text-sm">
            <summary className="cursor-pointer">Versões anteriores ({versoes.length})</summary>
            <ul className="mt-2 grid gap-1">
              {versoes.map((v) => (
                <li key={v.versao} className="flex items-center justify-between gap-2">
                  <span>
                    Versão {v.versao} · {v.publicado ? 'publicada' : 'rascunho'}
                  </span>
                  <button type="button" onClick={() => setValor(v.valor)} className="underline underline-offset-4">
                    Repor nos campos
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <div aria-label="Pré-visualização" className="rounded-[24px] bg-[#0b0a09] p-6 text-[#efe8da]">
        <p className="text-xs tracking-[0.2em] text-[#a8a092] uppercase">Pré-visualização</p>
        <p className="mt-4 text-xs tracking-[0.2em] text-[#e9a35c] uppercase">{ver(chave === 'inicio.hero' ? 'etiqueta' : 'eyebrow')}</p>
        <p className="mt-2 text-2xl font-medium tracking-[-0.03em]">{ver('titulo')}</p>
        <p className="mt-3 text-sm text-[#a8a092]">{ver(chave === 'inicio.hero' ? 'texto' : 'lead')}</p>
        {chave === 'inicio.hero' && (
          <p className="mt-5 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-[#efe8da] px-4 py-2 text-[#0b0a09]">{ver('cta')}</span>
            <span className="rounded-full border border-[#efe8da]/30 px-4 py-2">{ver('secundario')}</span>
          </p>
        )}
      </div>
    </section>
  );
}
