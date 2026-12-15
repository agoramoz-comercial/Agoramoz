import type { Texto } from '@/content/types';

/**
 * Textos da AGORAMOZ Skills Store. Enquadramento ZABATAINA: o título diz o
 * resultado; as provas são factos verificáveis (nada de clientes ou números
 * que não temos).
 */
export const LOJA = {
  metaTitulo: { pt: 'Skills Store — skills de IA para empresas', en: 'Skills Store — AI skills for businesses' },
  metaDescricao: {
    pt: 'Skills CODEFORGE 3000, WIE-X e ZABATAINA 3000 para o Claude, e pacotes com instalação pela equipa AGORAMOZ. Pagamento seguro com PayPal e entrega imediata.',
    en: 'CODEFORGE 3000, WIE-X and ZABATAINA 3000 skills for Claude, plus bundles with setup by the AGORAMOZ team. Secure PayPal payment and instant delivery.',
  },
  inicio: { pt: 'Início', en: 'Home' },
  trilho: { pt: 'Skills Store', en: 'Skills Store' },
  etiqueta: { pt: 'AGORAMOZ Skills Store', en: 'AGORAMOZ Skills Store' },
  titulo: {
    pt: 'Ponha o Claude a trabalhar como uma equipa sénior.',
    en: 'Put Claude to work like a senior team.',
  },
  lead: {
    pt: 'As mesmas skills com que construímos e operamos o agoramoz.com: negócio, planeamento técnico e engenharia, prontas a instalar no seu projecto.',
    en: 'The same skills we use to build and run agoramoz.com: business, technical planning and engineering, ready to install in your project.',
  },
  provas: [
    { pt: 'Usadas em produção no agoramoz.com', en: 'Used in production on agoramoz.com' },
    { pt: 'Pagamento seguro com PayPal', en: 'Secure payment with PayPal' },
    { pt: 'Download imediato após o pagamento', en: 'Instant download after payment' },
  ] as readonly Texto[],
  inspirar: { pt: 'Escolha a sua skill', en: 'Choose your skill' },
  porPeca: { pt: '/ licença', en: '/ licence' },
  ver: { pt: 'Ver detalhes', en: 'View details' },
  voltar: { pt: 'Voltar à loja', en: 'Back to the store' },
  navCatalogo: { pt: 'Catálogo', en: 'Catalogue' },
  navPacotes: { pt: 'Pacotes', en: 'Bundles' },
  navServicos: { pt: 'Serviços', en: 'Services' },
  navAjuda: { pt: 'Falar connosco', en: 'Talk to us' },
  recebe: { pt: 'O que recebe', en: 'What you get' },
  bonus: { pt: 'Bónus', en: 'Bonuses' },
  garantia: { pt: 'Garantia', en: 'Guarantee' },
  entrega: { pt: 'Como é entregue', en: 'How it is delivered' },
  requisitos: { pt: 'Requisitos', en: 'Requirements' },
  comprar: { pt: 'Comprar', en: 'Buy' },
  comprarCom: { pt: 'Pagar com PayPal', en: 'Pay with PayPal' },
  nome: { pt: 'Nome', en: 'Name' },
  email: { pt: 'E-mail', en: 'Email' },
  empresa: { pt: 'Empresa (opcional)', en: 'Company (optional)' },
  telefone: { pt: 'Telefone (opcional)', en: 'Phone (optional)' },
  aceito: {
    pt: 'Aceito os termos de venda e a política de privacidade. A licença é para uso na minha organização.',
    en: 'I accept the terms of sale and the privacy policy. The licence is for use within my organisation.',
  },
  seguro: {
    pt: 'Paga no site do PayPal; nunca vemos os dados do seu cartão. A compra fica registada em seu nome.',
    en: 'You pay on PayPal’s site; we never see your card details. The purchase is registered in your name.',
  },
  aEnviar: { pt: 'A abrir o PayPal…', en: 'Opening PayPal…' },
  erroDados: { pt: 'Verifique o nome, o e-mail e a caixa dos termos.', en: 'Check your name, email and the terms box.' },
  erroGeral: { pt: 'Não foi possível iniciar o pagamento. Tente de novo ou fale connosco.', en: 'We could not start the payment. Try again or talk to us.' },
  indisponivel: {
    pt: 'A compra online abre em breve. Fale connosco para reservar já.',
    en: 'Online purchase opens soon. Talk to us to reserve now.',
  },
  reservar: { pt: 'Reservar pelo WhatsApp', en: 'Reserve on WhatsApp' },
  cancelado: { pt: 'O pagamento foi cancelado. Nada foi cobrado.', en: 'The payment was cancelled. Nothing was charged.' },
  erroPagamento: {
    pt: 'Não conseguimos confirmar o pagamento. Se foi cobrado, escreva-nos e resolvemos de imediato.',
    en: 'We could not confirm the payment. If you were charged, write to us and we will sort it out right away.',
  },
  obrigadoTitulo: { pt: 'Compra confirmada.', en: 'Purchase confirmed.' },
  obrigadoTexto: {
    pt: 'Enviámos também um e-mail com a ligação de download e o recibo.',
    en: 'We have also sent you an email with the download link and the receipt.',
  },
  descarregar: { pt: 'Descarregar', en: 'Download' },
  marcarSessao: { pt: 'Marcar a primeira sessão', en: 'Book the first session' },
  ligacaoInvalida: {
    pt: 'Esta ligação expirou ou já foi usada o número máximo de vezes. Escreva-nos e enviamos outra.',
    en: 'This link has expired or reached its download limit. Write to us and we will send a new one.',
  },
  proposta: {
    pt: 'Preços e garantias em validação final.',
    en: 'Prices and guarantees under final review.',
  },
} as const;
