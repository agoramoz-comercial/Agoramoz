/**
 * O botão «Falar no WhatsApp»: abre a conversa com a equipa e a mensagem
 * pronta (a pessoa é que envia). Com o link do PDF quando existe.
 */
export function urlWhatsapp(numeroE164: string, idioma: string, linkPdf?: string): string {
  const texto =
    idioma === 'en'
      ? `Hello, I have just completed the AGORAMOZ diagnostic.${linkPdf ? ` My preliminary framing: ${linkPdf}` : ''}`
      : `Olá, acabei de fazer o diagnóstico AGORAMOZ.${linkPdf ? ` O meu enquadramento: ${linkPdf}` : ''}`;
  return `https://wa.me/${numeroE164.replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`;
}
