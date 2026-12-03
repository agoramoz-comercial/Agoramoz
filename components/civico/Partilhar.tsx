'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button';
import { CIVICO } from '@/content/civico';
import { SITE } from '@/content/site';
import type { ArtigoOficial } from '@/lib/civico/conferir';
import { botoesVisiveis, planoDaAccao, precisaDoPdf, type Accao, type Capacidades } from '@/lib/civico/partilha';
import type { Resposta } from '@/lib/civico/resposta';

/**
 * As acções do documento: Descarregar PDF, WhatsApp e LinkedIn.
 * O contrato está em `lib/civico/partilha.ts`; aqui só se executa.
 * O PDF é pedido uma vez por resposta e fica na memória do separador.
 */

const D = CIVICO.documento;

interface Pronto {
  readonly ficheiro: File;
  readonly ligacao: string | null;
}

function podePartilharFicheiros(): boolean {
  try {
    const teste = new File([new Uint8Array(1)], 'teste.pdf', { type: 'application/pdf' });
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [teste] });
  } catch {
    return false;
  }
}

const semSubscricao = () => () => {};

export function Partilhar({
  pergunta,
  resposta,
  oficial,
  partilhaPorLigacao,
}: {
  pergunta: string;
  resposta: Resposta;
  oficial: readonly ArtigoOficial[];
  partilhaPorLigacao: boolean;
}) {
  // A capacidade do browser não muda durante a visita: lê-se uma vez, e no servidor é falsa.
  const podeFicheiro = useSyncExternalStore(semSubscricao, podePartilharFicheiros, () => false);
  const [ocupado, setOcupado] = useState<Accao | null>(null);
  const [erro, setErro] = useState(false);
  const cache = useRef<Pronto | null>(null);

  const c: Capacidades = { podeFicheiro, partilhaPorLigacao };

  async function obter(): Promise<Pronto> {
    if (cache.current) return cache.current;
    const res = await fetch('/api/civico/documento', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pergunta, resposta, oficial: oficial.map((a) => ({ numero: a.numero, n: a.n })) }),
    });
    if (!res.ok) throw new Error(String(res.status));
    const nome = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'agoramoz-civico.pdf';
    const ficheiro = new File([await res.blob()], nome, { type: 'application/pdf' });
    cache.current = { ficheiro, ligacao: res.headers.get('x-civico-ligacao') };
    return cache.current;
  }

  async function agir(accao: Accao) {
    setErro(false);
    const t = { pergunta, resumo: resposta.texto, pagina: `${SITE.url}/civico` };
    // Uma janela aberta depois de um `await` é bloqueada: abre-se já, vazia, e recebe o endereço depois.
    const previsto = planoDaAccao(accao, c, { ...t, ligacao: null });
    const janela = previsto.tipo === 'abrir' ? window.open('about:blank', '_blank') : null;
    if (janela) janela.opener = null;
    setOcupado(accao);
    try {
      const pronto = precisaDoPdf(accao, c) ? await obter() : null;
      const plano = planoDaAccao(accao, c, { ...t, ligacao: pronto?.ligacao ?? null });
      if (plano.tipo === 'abrir') {
        if (janela) janela.location.href = plano.url;
        else window.open(plano.url, '_blank', 'noopener,noreferrer');
      } else if (plano.tipo === 'partilhar-ficheiro' && pronto) {
        try {
          await navigator.share({ files: [pronto.ficheiro], title: D.partilhaTitulo, text: pergunta });
        } catch (e) {
          if ((e as { name?: string }).name !== 'AbortError') throw e;
        }
      } else if (pronto) {
        const url = URL.createObjectURL(pronto.ficheiro);
        const a = document.createElement('a');
        a.href = url;
        a.download = pronto.ficheiro.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
    } catch {
      janela?.close();
      setErro(true);
    } finally {
      setOcupado(null);
    }
  }

  const visiveis = botoesVisiveis(c);
  const rotulo: Record<Accao, string> = { descarregar: D.descarregar, whatsapp: D.whatsapp, linkedin: D.linkedin };

  return (
    <div className="grid gap-2" data-civico-partilhar="">
      <div className="flex flex-wrap gap-3">
        {visiveis.map((accao) => (
          <Button
            key={accao}
            type="button"
            variant={accao === 'descarregar' ? 'solid' : 'outline'}
            size="sm"
            data-accao={accao}
            aria-busy={ocupado === accao}
            disabled={ocupado !== null}
            onClick={() => void agir(accao)}
          >
            {ocupado === accao ? D.aPreparar : rotulo[accao]}
          </Button>
        ))}
      </div>
      {visiveis.includes('linkedin') && !podeFicheiro && <p className="text-xs text-[color:var(--muted)]">{D.notaLinkedin}</p>}
      <p role="status" aria-live="polite" className="text-xs text-[color:var(--signal)]">
        {erro ? D.erro : ''}
      </p>
    </div>
  );
}
