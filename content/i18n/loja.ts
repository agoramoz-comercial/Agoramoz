import type { Texto } from '@/content/types';

/**
 * Textos da AGORAMOZ Skills Store. Enquadramento ZABATAINA: o título diz o
 * resultado; as provas são factos verificáveis (nada de clientes ou números
 * que não temos).
 */
export const LOJA = {
  metaTitulo: { pt: 'Diagnósticos pagos para a sua empresa', en: 'Paid diagnoses for your business' },
  metaDescricao: {
    pt: 'O diagnóstico completo da sua empresa pela equipa AGORAMOZ: as 8 áreas do método ZABATAINA, relatório executivo e plano de 90 dias. Pagamento seguro com PayPal.',
    en: 'A full diagnosis of your business by the AGORAMOZ team: the 8 ZABATAINA areas, an executive report and a 90-day plan. Secure PayPal payment.',
  },
  inicio: { pt: 'Início', en: 'Home' },
  trilho: { pt: 'Diagnósticos pagos', en: 'Paid diagnoses' },
  etiqueta: { pt: 'AGORAMOZ · Diagnóstico Completo', en: 'AGORAMOZ · Full Diagnosis' },
  titulo: {
    pt: 'Saiba o que trava o crescimento da sua empresa em 10 dias úteis.',
    en: 'Find out what is holding your business back in 10 working days.',
  },
  lead: {
    pt: 'O diagnóstico que prometemos, feito pela nossa equipa: uma entrevista, as 8 áreas do negócio analisadas, um relatório com números e um plano de 90 dias com as 3 decisões que valem mais. O diagnóstico online gratuito vem incluído como bónus.',
    en: 'The diagnosis we promised, done by our team: one interview, the 8 business areas analysed, a report with numbers and a 90-day plan with the 3 decisions worth most. The free online diagnosis comes included as a bonus.',
  },
  provas: [
    { pt: 'Método ZABATAINA, com fonte para cada número', en: 'ZABATAINA method, with a source for every number' },
    { pt: 'Pagamento seguro com PayPal', en: 'Secure payment with PayPal' },
    { pt: 'Garantia: 3 acções concretas ou devolvemos', en: 'Guarantee: 3 concrete actions or your money back' },
  ] as readonly Texto[],
  inspirar: { pt: 'Escolha o seu diagnóstico', en: 'Choose your diagnosis' },
  porPeca: { pt: '/ empresa', en: '/ company' },
  urgencia: { pt: 'Vagas e prazo:', en: 'Places and deadline:' },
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
  comprarCartao: { pt: 'Pagar com cartão', en: 'Pay by card' },
  metodo: { pt: 'Como quer pagar?', en: 'How would you like to pay?' },
  metodoCartao: { pt: 'Cartão de crédito ou débito', en: 'Credit or debit card' },
  metodoCartaoNota: { pt: 'Visa, Mastercard, American Express. Não precisa de conta PayPal.', en: 'Visa, Mastercard, American Express. No PayPal account needed.' },
  metodoPaypal: { pt: 'Conta PayPal', en: 'PayPal account' },
  metodoPaypalNota: { pt: 'Entre na sua conta e pague com o saldo ou o cartão guardado.', en: 'Log in and pay with your balance or saved card.' },
  precoNormal: { pt: 'Preço normal', en: 'Normal price' },
  nome: { pt: 'Nome', en: 'Name' },
  email: { pt: 'E-mail', en: 'Email' },
  empresa: { pt: 'Empresa (opcional)', en: 'Company (optional)' },
  telefone: { pt: 'Telefone (opcional)', en: 'Phone (optional)' },
  aceito: {
    pt: 'Aceito os termos de venda e a política de privacidade.',
    en: 'I accept the terms of sale and the privacy policy.',
  },
  seguro: {
    pt: 'O pagamento é processado pelo PayPal, com ou sem conta: nunca vemos os dados do seu cartão. A compra fica registada em seu nome.',
    en: 'Payment is processed by PayPal, with or without an account: we never see your card details. The purchase is registered in your name.',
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
    pt: 'Enviámos também um e-mail com o recibo e os próximos passos.',
    en: 'We have also sent you an email with the receipt and next steps.',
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
