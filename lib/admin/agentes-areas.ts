/** As áreas do painel onde se pode pedir a um agente (AG-AREA-01). */
export const AREAS = ['central', 'diagnosticos', 'news', 'cursos', 'inqueritos'] as const;
export type Area = (typeof AREAS)[number];

export const ROTA_DA_AREA: Readonly<Record<Area, string>> = {
  central: '/admin/agentes',
  diagnosticos: '/admin/diagnosticos',
  news: '/admin/news',
  cursos: '/admin/cursos',
  inqueritos: '/admin/inqueritos',
};

