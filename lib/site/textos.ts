import 'server-only';
import { cache } from 'react';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { limparValor, type ChaveSite, type LinguaSite, type ValorSite } from './campos';

const LIMITE_MS = 1500;

/**
 * A versão publicada mais recente de um bloco, já limpa. Sem base, sem a 0026,
 * lenta ou com erro: devolve `{}` e o site mostra o texto do código.
 */
export const lerTextoSite = cache(async (chave: ChaveSite, lingua: LinguaSite): Promise<ValorSite> => {
  const db = dbAdmin();
  if (!db) return {};
  try {
    const pedido = db
      .from('site_textos')
      .select('valor')
      .eq('chave', chave)
      .eq('lingua', lingua)
      .not('publicado_em', 'is', null)
      .order('versao', { ascending: false })
      .limit(1)
      .maybeSingle();
    const tempo = new Promise<null>((r) => setTimeout(() => r(null), LIMITE_MS));
    const r = await Promise.race([pedido, tempo]);
    if (!r || r.error || !r.data) return {};
    return limparValor(chave, (r.data as { valor: unknown }).valor);
  } catch {
    log.warn('site.textos', { outcome: 'failed', reason: 'leitura' });
    return {};
  }
});
