'use server';

import { requireRole } from '@/lib/auth/session';
import { dominioValido, lerSite, type Enriquecimento } from '@/lib/crm/enriquecer';
import { log } from '@/lib/log/logger';

export type EstadoEnriquecer = { ok: true; dados: Enriquecimento } | { ok: false; mensagem: string } | null;

const MAX_BYTES = 1_000_000;

/**
 * Lê o site público do domínio da organização. Segue no máximo 3
 * redireccionamentos e só para domínios públicos: nenhum pedido sai para
 * endereços internos.
 */
export async function enriquecerOrganizacao(dominio: string): Promise<EstadoEnriquecer> {
  await requireRole(['admin', 'comercial']);
  if (!dominioValido(dominio)) return { ok: false, mensagem: 'Domínio inválido.' };

  let url = `https://${dominio.trim().toLowerCase()}/`;
  try {
    for (let salto = 0; salto < 4; salto++) {
      const r = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(6000),
        headers: { 'user-agent': 'AGORAMOZ-CRM/1.0 (+https://agoramoz.com)', accept: 'text/html' },
      });
      if (r.status >= 300 && r.status < 400) {
        const destino = new URL(r.headers.get('location') ?? '', url);
        if (destino.protocol !== 'https:' || destino.port || !dominioValido(destino.hostname))
          return { ok: false, mensagem: 'O site redirecciona para um endereço que não se segue.' };
        url = destino.href;
        continue;
      }
      if (!r.ok) return { ok: false, mensagem: `O site respondeu ${r.status}.` };
      if (!(r.headers.get('content-type') ?? '').includes('html')) return { ok: false, mensagem: 'O endereço não é uma página.' };
      const html = (await r.text()).slice(0, MAX_BYTES);
      log.info('crm.enriquecer', { outcome: 'accepted', reason: 'site' });
      return { ok: true, dados: lerSite(html, url, new URL(url).hostname) };
    }
    return { ok: false, mensagem: 'Redireccionamentos a mais.' };
  } catch {
    log.warn('crm.enriquecer', { outcome: 'failed', reason: 'rede' });
    return { ok: false, mensagem: 'Não foi possível ler o site.' };
  }
}
