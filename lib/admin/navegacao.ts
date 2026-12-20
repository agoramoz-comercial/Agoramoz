import type { Entrada, GrupoNav } from '@/components/admin/AdminNav';
import type { Permissoes, Regra } from './aeos';

/**
 * NAV-TAR-01 — Secções agrupadas por TAREFA (estudo do painel, 25/11/2026):
 * Hoje · Vender · Publicar · Ensinar · Medir · Configurar. São as mesmas
 * entradas, endereços e regras de antes (grupos AEOS); só muda o agrupamento.
 * Cada grupo é filtrado por flag, módulo e papel — uma entrada que daria 404
 * ou que o papel não usa não aparece. O Gabinete e o CEnO continuam onde
 * estavam em acesso (módulo próprio), agora em «Configurar».
 */
interface EntradaComRegra extends Entrada {
  readonly so?: Regra;
}

const GRUPOS: readonly { titulo: string; entradas: readonly EntradaComRegra[] }[] = [
  {
    titulo: 'Hoje',
    entradas: [
      { href: '/admin/inicio', texto: 'Início', icone: 'inicio' },
      { href: '/admin/guia', texto: 'Guia', icone: 'guia' },
      { href: '/admin', texto: 'Hoje', icone: 'hoje' },
      { href: '/admin/agentes', texto: 'Agentes', icone: 'agentes' },
      { href: '/admin/operacoes', texto: 'Operações', icone: 'operacoes' },
    ],
  },
  {
    titulo: 'Vender',
    entradas: [
      { href: '/admin/oportunidades', texto: 'Pipeline', icone: 'oportunidades' },
      { href: '/admin/diagnosticos', texto: 'Diagnósticos', icone: 'diagnosticos' },
      { href: '/admin/diagnosticos-completos', texto: 'Diagnósticos pagos', icone: 'entrevista' },
      { href: '/admin/propostas', texto: 'Propostas', icone: 'propostas' },
      { href: '/admin/agenda', texto: 'Agenda', icone: 'agenda' },
      { href: '/admin/facturacao', texto: 'Facturação', icone: 'facturacao' },
      { href: '/admin/loja', texto: 'Loja', icone: 'loja' },
      { href: '/admin/contactos', texto: 'Contactos', icone: 'contactos' },
      { href: '/admin/organizacoes', texto: 'Organizações', icone: 'organizacoes' },
    ],
  },
  {
    titulo: 'Publicar',
    entradas: [
      { href: '/admin/site', texto: 'Textos do site', icone: 'site', so: 'admin' },
      { href: '/admin/casos', texto: 'Casos', icone: 'casos' },
      { href: '/admin/linkedin', texto: 'LinkedIn', icone: 'linkedin' },
      { href: '/admin/news', texto: 'News', icone: 'news', so: 'news' },
      { href: '/admin/inqueritos', texto: 'Inquéritos', icone: 'inqueritos', so: 'inqueritos' },
    ],
  },
  {
    titulo: 'Ensinar',
    entradas: [
      { href: '/admin/cursos', texto: 'Cursos', icone: 'cursos' },
      { href: '/admin/skills', texto: 'Skills', icone: 'skills' },
    ],
  },
  {
    titulo: 'Medir',
    entradas: [
      { href: '/admin/painel', texto: 'Painel', icone: 'painel' },
      { href: '/admin/trafego', texto: 'Tráfego & SEO', icone: 'trafego' },
      { href: '/admin/aquisicao', texto: 'Aquisição', icone: 'aquisicao' },
      { href: '/admin/aeos', texto: 'Mapa AEOS', icone: 'aeos' },
    ],
  },
  {
    titulo: 'Configurar',
    entradas: [
      { href: '/admin/equipa', texto: 'Equipa', icone: 'equipa', so: 'admin' },
      { href: '/admin/fila', texto: 'Fila de envio', icone: 'fila', so: 'admin' },
      { href: '/admin/auditoria', texto: 'Auditoria', icone: 'auditoria', so: 'admin' },
      { href: '/admin/gabinete', texto: 'Gabinete', icone: 'gabinete', so: 'direcao' },
      { href: '/admin/energia', texto: 'Espaço CEnO', icone: 'energia', so: 'energia' },
    ],
  },
];

export type { Permissoes };

/**
 * OMX-NAV — Segunda aba, «Modo avançado» (ZABATAINA OMEGA X). Só para
 * administradores. O modo escolhe-se pela rota (`/admin/omega/*`): nada de
 * estado no browser. Memória, CRM e auditoria apontam para as secções que já
 * existem em vez de as refazer.
 */
export const BASE_OMEGA = '/admin/omega';

const GRUPOS_OMEGA: readonly GrupoNav[] = [
  {
    titulo: 'Comando',
    entradas: [
      { href: '/admin/omega', texto: 'Visão geral', icone: 'omega' },
      { href: '/admin/omega/comando', texto: 'Centro de Comando IA', icone: 'comando' },
    ],
  },
  {
    titulo: 'Agentes',
    entradas: [
      { href: '/admin/omega/agentes', texto: 'Registo de agentes', icone: 'agentes' },
      { href: '/admin/omega/execucoes', texto: 'Execuções', icone: 'execucoes' },
      { href: '/admin/omega/aprovacoes', texto: 'Aprovações', icone: 'aprovacoes' },
      { href: '/admin/agentes/memoria', texto: 'Memória', icone: 'memoria' },
    ],
  },
  {
    titulo: 'Sistema',
    entradas: [
      { href: '/admin/omega/integracoes', texto: 'Integrações', icone: 'integracoes' },
      { href: '/admin/omega/estado', texto: 'Estado da implementação', icone: 'estado' },
      { href: '/admin/auditoria', texto: 'Auditoria', icone: 'auditoria' },
    ],
  },
];

export function gruposOmega(admin: boolean): GrupoNav[] {
  return admin ? GRUPOS_OMEGA.map((g) => ({ titulo: g.titulo, entradas: [...g.entradas] })) : [];
}

export function emModoAvancado(caminho: string): boolean {
  return caminho === BASE_OMEGA || caminho.startsWith(`${BASE_OMEGA}/`);
}

export function gruposVisiveis(permite: Permissoes): GrupoNav[] {
  return GRUPOS.map((g) => ({
    titulo: g.titulo,
    entradas: g.entradas.filter((e) => !e.so || permite[e.so]).map(({ href, texto, icone }) => ({ href, texto, icone })),
  })).filter((g) => g.entradas.length > 0);
}

/**
 * O endereço guardado para «voltar à lista» só é aceite se for da própria
 * lista indicada — nunca um destino arbitrário vindo do armazenamento.
 */
export function destinoSeguro(guardado: string | null, lista: string): string {
  if (!guardado) return lista;
  const [caminho] = guardado.split('?');
  if (caminho !== lista) return lista;
  if (!/^[\w\-/?=&%.+]*$/.test(guardado)) return lista;
  return guardado;
}
