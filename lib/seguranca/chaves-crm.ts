import { serverEnv } from '@/lib/config/env';
import { chavesDe, type ChavesCifra } from './cifra';

let cache: { segredo: string | undefined; chaves: ChavesCifra | null } | undefined;

/** As chaves dos contactos, ou `null` sem `CRM_CIFRA_CHAVE` (nada se cifra). */
export function chavesCrm(): ChavesCifra | null {
  const segredo = serverEnv().CRM_CIFRA_CHAVE;
  if (!cache || cache.segredo !== segredo) cache = { segredo, chaves: chavesDe(segredo) };
  return cache.chaves;
}
