import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { chavesCrm } from '@/lib/seguranca/chaves-crm';

/**
 * Com os contactos cifrados (CRM_CIFRA_CHAVE), a base não consegue procurar
 * dentro do nome, do e-mail ou do telefone. A procura passa a ser feita aqui:
 * o cliente já decifra as respostas (lib/seguranca/cifra.ts), e o CRM tem a
 * escala de centenas a poucos milhares de contactos.
 *
 * Devolve `null` sem chave: quem chama usa o `ilike` da base, como antes.
 */
export const LIMITE_PROCURA = 5000;

export function procuraCifradaActiva(): boolean {
  return chavesCrm() !== null;
}

export async function idsDeContactosQueContem(sb: SupabaseClient, termo: string): Promise<string[] | null> {
  if (!procuraCifradaActiva()) return null;
  const t = termo.trim().toLocaleLowerCase('pt');
  if (!t) return [];
  const { data, error } = await sb.from('contacts').select('id, name, email, phone').limit(LIMITE_PROCURA);
  if (error || !data) return [];
  return contactosQueContem(data as Contacto[], t).map((c) => c.id);
}

export interface Contacto {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
}

export function contactosQueContem<T extends Contacto>(lista: T[], termo: string): T[] {
  const t = termo.trim().toLocaleLowerCase('pt');
  const digitos = t.replace(/\D/g, '');
  return lista.filter(
    (c) =>
      (c.name ?? '').toLocaleLowerCase('pt').includes(t) ||
      (c.email ?? '').toLocaleLowerCase('pt').includes(t) ||
      (digitos.length >= 3 && (c.phone ?? '').replace(/\D/g, '').includes(digitos)),
  );
}
