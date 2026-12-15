'use client';

import { useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { LOJA } from '@/content/i18n/loja';
import { t } from '@/lib/i18n/texto';

const campo = 'mt-1 w-full rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 text-white placeholder-white/50 outline-none focus:border-white/70';

/**
 * Formulário curto e botão de pagamento. Envia só o produto e os dados do
 * comprador; o servidor cria a ordem com o preço do catálogo e devolve a
 * ligação de aprovação do PayPal, para onde o browser segue.
 */
export function FormCompra({ produtoId, idioma, preco }: { produtoId: string; idioma: 'pt' | 'en'; preco: string }) {
  const [estado, setEstado] = useState<'livre' | 'a-enviar' | 'erro-dados' | 'erro'>('livre');

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEstado('a-enviar');
    try {
      const r = await fetch('/api/loja/encomenda', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          produtoId,
          idioma,
          nome: f.get('nome'),
          email: f.get('email'),
          empresa: f.get('empresa') ?? '',
          telefone: f.get('telefone') ?? '',
          aceito: f.get('aceito') === 'on',
          fax: f.get('fax') ?? '',
        }),
      });
      if (r.status === 422) return setEstado('erro-dados');
      const j = (await r.json().catch(() => ({}))) as { aprovar?: string };
      if (!r.ok || !j.aprovar?.startsWith('https://')) return setEstado('erro');
      window.location.assign(j.aprovar);
    } catch {
      setEstado('erro');
    }
  }

  return (
    <form onSubmit={enviar} className="grid gap-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          {t(LOJA.nome, idioma)}
          <input name="nome" required minLength={2} maxLength={120} autoComplete="name" className={campo} />
        </label>
        <label className="text-sm">
          {t(LOJA.email, idioma)}
          <input name="email" type="email" required maxLength={200} autoComplete="email" className={campo} />
        </label>
        <label className="text-sm">
          {t(LOJA.empresa, idioma)}
          <input name="empresa" maxLength={160} autoComplete="organization" className={campo} />
        </label>
        <label className="text-sm">
          {t(LOJA.telefone, idioma)}
          <input name="telefone" type="tel" maxLength={24} autoComplete="tel" className={campo} />
        </label>
      </div>
      <input name="fax" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <label className="flex items-start gap-2 text-sm text-white/85">
        <input name="aceito" type="checkbox" required className="mt-1 size-4 accent-[#FFD21F]" />
        {t(LOJA.aceito, idioma)}
      </label>
      <button
        type="submit"
        disabled={estado === 'a-enviar'}
        className="mt-1 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#FFD21F] px-6 font-semibold text-[#0b0b0c] hover:bg-[#ffdb4d] disabled:opacity-70"
      >
        {estado === 'a-enviar' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Lock className="size-4" aria-hidden />}
        {estado === 'a-enviar' ? t(LOJA.aEnviar, idioma) : `${t(LOJA.comprarCom, idioma)} (${preco})`}
      </button>
      <p className="text-xs text-white/70">{t(LOJA.seguro, idioma)}</p>
      <p role="alert" aria-live="polite" className="text-sm text-[#ffb4a3]">
        {estado === 'erro-dados' ? t(LOJA.erroDados, idioma) : estado === 'erro' ? t(LOJA.erroGeral, idioma) : ''}
      </p>
    </form>
  );
}
