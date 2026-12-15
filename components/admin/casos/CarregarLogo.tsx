'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { pedirUploadLogo, registarCliente } from '@/lib/admin/casos-actions';

type Estado = { tipo: 'ok' | 'erro' | 'a-enviar'; texto: string } | null;

/** Envia o logótipo ao bucket com URL assinado e regista o cliente (ou troca o logótipo). */
async function enviarLogo(sector: string, ficheiro: File): Promise<{ ok: true; path: string } | { ok: false; erro: string }> {
  const pedido = await pedirUploadLogo(sector, ficheiro.name, ficheiro.size);
  if (!pedido.ok) return pedido;
  const corpo = new FormData();
  corpo.append('cacheControl', '31536000');
  corpo.append('', ficheiro);
  try {
    const r = await fetch(pedido.url, { method: 'PUT', body: corpo, headers: { 'x-upsert': 'false' } });
    if (!r.ok) return { ok: false, erro: `O armazenamento respondeu ${r.status}.` };
  } catch {
    return { ok: false, erro: 'O envio falhou (rede). Tente outra vez.' };
  }
  return { ok: true, path: pedido.path };
}

const campo = 'h-10 rounded-md border border-[color:var(--border)] bg-transparent px-2';

/** Formulário «Adicionar empresa»: nome, ligação opcional, ordem e logótipo sem fundo. */
export function NovoCliente({ sector }: { sector: string }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [estado, setEstado] = useState<Estado>(null);

  async function submeter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ficheiro = f.get('logo');
    if (!(ficheiro instanceof File) || !ficheiro.size) return setEstado({ tipo: 'erro', texto: 'Escolha o logótipo (PNG ou WebP sem fundo).' });
    setEstado({ tipo: 'a-enviar', texto: 'A enviar o logótipo…' });
    const up = await enviarLogo(sector, ficheiro);
    if (!up.ok) return setEstado({ tipo: 'erro', texto: up.erro });
    const r = await registarCliente({
      sector,
      nome: String(f.get('nome') ?? ''),
      url: String(f.get('url') ?? ''),
      ordem: Number(f.get('ordem') ?? 0),
      path: up.path,
    });
    if (!r.ok) return setEstado({ tipo: 'erro', texto: r.erro ?? 'Falhou.' });
    setEstado({ tipo: 'ok', texto: 'Empresa adicionada ao carrossel.' });
    form.current?.reset();
    router.refresh();
  }

  return (
    <form ref={form} onSubmit={submeter} className="grid gap-3 sm:grid-cols-[1fr_1fr_5rem]">
      <label className="grid gap-1 text-sm">
        Empresa
        <input name="nome" required minLength={2} maxLength={120} className={campo} />
      </label>
      <label className="grid gap-1 text-sm">
        Ligação (opcional)
        <input name="url" type="url" placeholder="https://" className={campo} />
      </label>
      <label className="grid gap-1 text-sm">
        Ordem
        <input name="ordem" type="number" defaultValue={0} className={`${campo} w-20`} />
      </label>
      <label className="grid gap-1 text-sm sm:col-span-2">
        Logótipo sem fundo (PNG ou WebP, até 1 MB)
        <input name="logo" type="file" accept="image/png,image/webp" required className="text-sm" />
      </label>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={estado?.tipo === 'a-enviar'}
          className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[color:var(--ink,#0b0b0c)] px-4 text-sm font-medium text-white disabled:opacity-60"
        >
          <Upload className="size-4" aria-hidden /> Adicionar
        </button>
      </div>
      {estado && (
        <p role="status" className={`text-sm sm:col-span-3 ${estado.tipo === 'erro' ? 'text-[#b42318]' : ''}`}>
          {estado.texto}
        </p>
      )}
    </form>
  );
}

/** Troca o logótipo de uma empresa já registada. */
export function TrocarLogo({ sector, cliente }: { sector: string; cliente: string }) {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>(null);
  async function trocar(ficheiro: File) {
    setEstado({ tipo: 'a-enviar', texto: 'A enviar…' });
    const up = await enviarLogo(sector, ficheiro);
    if (!up.ok) return setEstado({ tipo: 'erro', texto: up.erro });
    const r = await registarCliente({ sector, cliente, nome: '', url: '', ordem: 0, path: up.path });
    if (!r.ok) return setEstado({ tipo: 'erro', texto: r.erro ?? 'Falhou.' });
    setEstado(null);
    router.refresh();
  }
  return (
    <span className="inline-flex items-center gap-2">
      <label className="cursor-pointer text-xs underline">
        Trocar logótipo
        <input
          type="file"
          accept="image/png,image/webp"
          className="sr-only"
          disabled={estado?.tipo === 'a-enviar'}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void trocar(f);
          }}
        />
      </label>
      {estado && <span className={`text-xs ${estado.tipo === 'erro' ? 'text-[#b42318]' : ''}`}>{estado.texto}</span>}
    </span>
  );
}
