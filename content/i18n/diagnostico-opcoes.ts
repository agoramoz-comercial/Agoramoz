import type { Texto } from '@/content/types';

/**
 * Respostas fechadas do cartão «Problema» do diagnóstico. O visitante escolhe;
 * não escreve. O que se guarda é o texto em português das opções escolhidas,
 * separado por «; », nos mesmos campos de antes (`problemImpact`,
 * `currentSystems`, `desiredDecision`), para que o admin, o e-mail e a base de
 * dados continuem iguais.
 */
type Opcao = { readonly id: string; readonly texto: Texto };

const o = (id: string, pt: string, en: string, fr: string, es: string, de: string, ar: string): Opcao => ({
  id,
  texto: { pt, en, fr, es, de, ar },
});

/** Onde a operação está bloqueada (escolha múltipla). */
export const BLOQUEIOS: readonly Opcao[] = [
  o(
    'manual',
    'Trabalho manual e repetitivo',
    'Manual, repetitive work',
    'Travail manuel et répétitif',
    'Trabajo manual y repetitivo',
    'Manuelle, sich wiederholende Arbeit',
    'عمل يدوي ومتكرر',
  ),
  o(
    'excel',
    'Dependência de Excel e papel',
    'Reliance on Excel and paper',
    'Dépendance à Excel et au papier',
    'Dependencia de Excel y papel',
    'Abhängigkeit von Excel und Papier',
    'الاعتماد على Excel والورق',
  ),
  o(
    'atrasos',
    'Atrasos em aprovações ou entregas',
    'Delays in approvals or deliveries',
    'Retards dans les validations ou les livraisons',
    'Retrasos en aprobaciones o entregas',
    'Verzögerungen bei Freigaben oder Lieferungen',
    'تأخير في الموافقات أو التسليمات',
  ),
  o('erros', 'Erros e retrabalho', 'Errors and rework', 'Erreurs et reprises', 'Errores y retrabajo', 'Fehler und Nacharbeit', 'أخطاء وإعادة عمل'),
  o(
    'visibilidade',
    'Pouca visibilidade para a direção',
    'Poor visibility for management',
    'Peu de visibilité pour la direction',
    'Poca visibilidad para la dirección',
    'Wenig Transparenz für die Leitung',
    'ضعف الرؤية لدى الإدارة',
  ),
  o(
    'desligados',
    'Sistemas que não comunicam entre si',
    'Systems that do not talk to each other',
    'Des systèmes qui ne communiquent pas',
    'Sistemas que no se comunican entre sí',
    'Systeme, die nicht miteinander verbunden sind',
    'أنظمة لا تتواصل في ما بينها',
  ),
  o(
    'clientes',
    'Atendimento lento ao cliente',
    'Slow customer service',
    'Service client lent',
    'Atención al cliente lenta',
    'Langsamer Kundenservice',
    'بطء خدمة العملاء',
  ),
  o(
    'pessoas',
    'Dependência de uma ou duas pessoas',
    'Dependence on one or two people',
    'Dépendance à une ou deux personnes',
    'Dependencia de una o dos personas',
    'Abhängigkeit von ein oder zwei Personen',
    'الاعتماد على شخص أو شخصين',
  ),
  o(
    'presenca',
    'Presença digital fraca ou desatualizada',
    'Weak or outdated online presence',
    'Présence en ligne faible ou dépassée',
    'Presencia digital débil o desactualizada',
    'Schwache oder veraltete Online-Präsenz',
    'حضور رقمي ضعيف أو قديم',
  ),
  o(
    'seguranca',
    'Riscos de segurança ou perda de dados',
    'Security risks or data loss',
    'Risques de sécurité ou perte de données',
    'Riesgos de seguridad o pérdida de datos',
    'Sicherheitsrisiken oder Datenverlust',
    'مخاطر أمنية أو فقدان البيانات',
  ),
];

/** Sistemas que participam no processo (escolha múltipla). */
export const SISTEMAS: readonly Opcao[] = [
  o(
    'excel',
    'Excel ou Google Sheets',
    'Excel or Google Sheets',
    'Excel ou Google Sheets',
    'Excel o Google Sheets',
    'Excel oder Google Sheets',
    'Excel أو Google Sheets',
  ),
  o('papel', 'Papel e formulários', 'Paper and forms', 'Papier et formulaires', 'Papel y formularios', 'Papier und Formulare', 'الورق والاستمارات'),
  o('email', 'E-mail e WhatsApp', 'Email and WhatsApp', 'E-mail et WhatsApp', 'Correo y WhatsApp', 'E-Mail und WhatsApp', 'البريد الإلكتروني وواتساب'),
  o(
    'erp',
    'ERP ou faturação (Primavera, SAP, Odoo…)',
    'ERP or invoicing (Primavera, SAP, Odoo…)',
    'ERP ou facturation (Primavera, SAP, Odoo…)',
    'ERP o facturación (Primavera, SAP, Odoo…)',
    'ERP oder Fakturierung (Primavera, SAP, Odoo…)',
    'نظام ERP أو الفوترة (Primavera وSAP وOdoo…)',
  ),
  o('crm', 'CRM', 'CRM', 'CRM', 'CRM', 'CRM', 'نظام CRM'),
  o(
    'website',
    'Website ou loja online',
    'Website or online shop',
    'Site web ou boutique en ligne',
    'Sitio web o tienda online',
    'Website oder Onlineshop',
    'موقع إلكتروني أو متجر إلكتروني',
  ),
  o(
    'interno',
    'Software feito à medida',
    'Custom-built software',
    'Logiciel sur mesure',
    'Software a medida',
    'Individualsoftware',
    'برمجيات مصمّمة حسب الطلب',
  ),
  o(
    'nenhum',
    'Ainda não usamos sistemas',
    'We do not use systems yet',
    "Nous n'utilisons pas encore de système",
    'Aún no usamos sistemas',
    'Wir nutzen noch keine Systeme',
    'لا نستخدم أنظمة بعد',
  ),
];

/** A decisão que pretende tomar (escolha única). */
export const DECISOES: readonly Opcao[] = [
  o(
    'perceber',
    'Perceber o problema e o custo atual',
    'Understand the problem and its current cost',
    'Comprendre le problème et son coût actuel',
    'Entender el problema y su coste actual',
    'Das Problem und seine heutigen Kosten verstehen',
    'فهم المشكلة وتكلفتها الحالية',
  ),
  o(
    'escolher',
    'Escolher entre comprar e construir',
    'Choose between buying and building',
    'Choisir entre acheter et développer',
    'Elegir entre comprar y construir',
    'Zwischen Kaufen und Entwickeln wählen',
    'الاختيار بين الشراء والبناء',
  ),
  o(
    'orcamento',
    'Ter um orçamento para aprovar',
    'Get a budget to approve',
    'Obtenir un budget à faire valider',
    'Tener un presupuesto para aprobar',
    'Ein Budget zur Freigabe erhalten',
    'الحصول على ميزانية للموافقة عليها',
  ),
  o(
    'piloto',
    'Começar com um piloto',
    'Start with a pilot',
    'Commencer par un pilote',
    'Empezar con un piloto',
    'Mit einem Pilotprojekt beginnen',
    'البدء بمشروع تجريبي',
  ),
  o(
    'substituir',
    'Substituir ou corrigir um sistema existente',
    'Replace or fix an existing system',
    'Remplacer ou corriger un système existant',
    'Sustituir o corregir un sistema existente',
    'Ein bestehendes System ersetzen oder reparieren',
    'استبدال نظام قائم أو إصلاحه',
  ),
  o('naosei', 'Ainda não sei', 'I do not know yet', 'Je ne sais pas encore', 'Aún no lo sé', 'Ich weiß es noch nicht', 'لا أعرف بعد'),
];

export const SEPARADOR = '; ';

/** Ids escolhidos → texto em português guardado no campo. */
export function paraCampo(lista: readonly Opcao[], ids: readonly string[]): string {
  return lista
    .filter((x) => ids.includes(x.id))
    .map((x) => x.texto.pt)
    .join(SEPARADOR);
}

/** Texto guardado → ids (para voltar a marcar as escolhas). */
export function doCampo(lista: readonly Opcao[], valor: string): string[] {
  const partes = valor.split(SEPARADOR).map((s) => s.trim());
  return lista.filter((x) => partes.includes(x.texto.pt)).map((x) => x.id);
}
