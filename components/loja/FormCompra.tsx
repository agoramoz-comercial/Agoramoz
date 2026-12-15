'use client';

import { useState } from 'react';
import { CreditCard, Loader2, Lock, Wallet } from 'lucide-react';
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
  const [metodo, setMetodo] = useState<'cartao' | 'paypal'>('cartao');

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
          metodo,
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
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">{t(LOJA.metodo, idioma)}</legend>
        {(
          [
            { id: 'cartao', icone: CreditCard, titulo: LOJA.metodoCartao, nota: LOJA.metodoCartaoNota },
            { id: 'paypal', icone: Wallet, titulo: LOJA.metodoPaypal, nota: LOJA.metodoPaypalNota },
          ] as const
        ).map((m) => (
          <label
            key={m.id}
            className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 transition ${
              metodo === m.id ? 'border-[#FFD21F] bg-white/15 shadow-[0_0_0_1px_#FFD21F]' : 'border-white/25 bg-white/5 hover:bg-white/10'
            }`}
          >
            <input
              type="radio"
              name="metodo"
              value={m.id}
              checked={metodo === m.id}
              onChange={() => setMetodo(m.id)}
              className="mt-1 size-4 accent-[#FFD21F]"
            />
            <m.icone className="mt-0.5 size-5 shrink-0" aria-hidden />
            <span className="grid gap-0.5">
              <span className="font-medium">{t(m.titulo, idioma)}</span>
              <span className="text-xs text-white/70">{t(m.nota, idioma)}</span>
              {m.id === 'cartao' && (
                <span className="mt-1 flex gap-1.5" aria-hidden>
                  {['VISA', 'Mastercard', 'AMEX'].map((b) => (
                    <span key={b} className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#0b0b0c]">
                      {b}
                    </span>
                  ))}
                </span>
              )}
            </span>
          </label>
        ))}
      </fieldset>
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
        {estado === 'a-enviar' ? t(LOJA.aEnviar, idioma) : `${t(metodo === 'cartao' ? LOJA.comprarCartao : LOJA.comprarCom, idioma)} (${preco})`}
      </button>
      <p className="text-xs text-white/70">{t(LOJA.seguro, idioma)}</p>
      <p role="alert" aria-live="polite" className="text-sm text-[#ffb4a3]">
        {estado === 'erro-dados' ? t(LOJA.erroDados, idioma) : estado === 'erro' ? t(LOJA.erroGeral, idioma) : ''}
      </p>
    </form>
  );
}
