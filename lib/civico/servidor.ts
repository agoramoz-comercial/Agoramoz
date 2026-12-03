import { serverEnv } from '@/lib/config/env';
import { segredoDoCivico } from '@/lib/civico/link-documento';

/**
 * O motor cívico está ligado e tem para onde chamar.
 *
 * Uma configuração inválida conta como desligado: a página `/civico` nunca
 * falha a construir por causa de uma variável mal posta — mostra o campo
 * desligado, e a rota regista `config-invalida` no primeiro pedido.
 */
export function motorCivicoLigado(): boolean {
  try {
    const env = serverEnv();
    return env.CIVICO_ENGINE === 'lovable' && Boolean(env.LOVABLE_CIVICO_URL);
  } catch {
    return false;
  }
}

/**
 * Há segredo para assinar o link partilhável do documento? Sem ele, o
 * WhatsApp no computador leva a ligação para a página e o LinkedIn só
 * aparece onde o telemóvel partilha o ficheiro.
 */
export function ligacaoDoDocumentoLigada(): boolean {
  try {
    return Boolean(segredoDoCivico(serverEnv()));
  } catch {
    return false;
  }
}
