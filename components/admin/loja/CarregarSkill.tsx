'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { confirmarUpload, pedirUpload } from '@/lib/admin/loja-actions';

/**
 * Carrega um ficheiro de skill para o bucket privado:
 * 1) o servidor valida e assina um URL de uso único;
 * 2) o browser envia o ficheiro directamente ao Supabase Storage;
 * 3) o servidor confirma que chegou e junta-o ao produto.
 */
export function CarregarSkill({ produtoId }: { produtoId: string }) {
  const entrada = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [estado, setEstado] = useState<{ tipo: 'ok' | 'erro' | 'a-enviar'; texto: string } | null>(null);

  async function enviar(ficheiro: File) {
    setEstado({ tipo: 'a-enviar', texto: `A enviar ${ficheiro.name}…` });
    const pedido = await pedirUpload(produtoId, ficheiro.name, ficheiro.size);
    if (!pedido.ok) return setEstado({ tipo: 'erro', texto: pedido.erro });
    const corpo = new FormData();
    corpo.append('cacheControl', '3600');
    corpo.append('', ficheiro);
    let resposta: Response;
    try {
      resposta = await fetch(pedido.url, { method: 'PUT', body: corpo, headers: { 'x-upsert': 'false' } });
    } catch {
      return setEstado({ tipo: 'erro', texto: 'O envio falhou (rede ou política de segurança). Tente outra vez.' });
    }
    if (!resposta.ok) return setEstado({ tipo: 'erro', texto: `O armazenamento respondeu ${resposta.status}.` });
    const c = await confirmarUpload(produtoId, pedido.path, ficheiro.name);
    if (!c.ok) return setEstado({ tipo: 'erro', texto: c.erro ?? 'Falhou.' });
    setEstado({ tipo: 'ok', texto: `${ficheiro.name} carregado.` });
    if (entrada.current) entrada.current.value = '';
    router.refresh();
  }

  return (
    <div>
      <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-[color:var(--border)] px-3 text-sm font-medium hover:bg-black/5">
        <Upload className="size-4" aria-hidden />
        Carregar ficheiro
        <input
          ref={entrada}
          type="file"
          accept=".zip,.pdf,.md,.skill,.gz,.tgz"
          className="sr-only"
          disabled={estado?.tipo === 'a-enviar'}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void enviar(f);
          }}
        />
      </label>
      {estado && (
        <p role="status" className={`mt-2 text-sm ${estado.tipo === 'erro' ? 'text-[#b42318]' : ''}`}>
          {estado.texto}
        </p>
      )}
    </div>
  );
}
