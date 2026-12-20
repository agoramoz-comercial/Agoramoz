'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Briefcase,
  Building2,
  ClipboardCheck,
  Video,
  FileText,
  History,
  Inbox,
  KeyRound,
  Landmark,
  Megaphone,
  LayoutDashboard,
  ListChecks,
  Network,
  Bot,
  CalendarDays,
  PencilRuler,
  Newspaper,
  Radar,
  Receipt,
  ShoppingBag,
  GraduationCap,
  Sun,
  UserCog,
  Users,
  Zap,
  type LucideIcon,
  Compass,
  BookOpen,
  Workflow,
  Sparkles,
  GalleryHorizontal,
  Orbit,
  Terminal,
  ListTree,
  ShieldCheck,
  Plug,
  ClipboardList,
  Brain,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';

const BASE_OMEGA = '/admin/omega';
const emOmega = (c: string) => c === BASE_OMEGA || c.startsWith(`${BASE_OMEGA}/`);

/** Os grupos do modo em que a rota está: Operação ou Modo avançado (OMX-NAV). */
export function gruposDoModo(caminho: string, grupos: readonly GrupoNav[], omega: readonly GrupoNav[] | undefined): readonly GrupoNav[] {
  return omega?.length && emOmega(caminho) ? omega : grupos;
}

/**
 * A navegação é um componente de cliente porque `aria-current` precisa de
 * saber onde estamos (um layout de servidor não sabe o caminho).
 *
 * O ícone viaja como chave e não como componente: uma função não atravessa a
 * fronteira servidor → cliente.
 */

const ICONES = {
  inicio: Compass,
  guia: BookOpen,
  operacoes: Workflow,
  skills: Sparkles,
  hoje: Sun,
  painel: LayoutDashboard,
  aeos: Network,
  agentes: Bot,
  agenda: CalendarDays,
  site: PencilRuler,
  propostas: FileText,
  facturacao: Receipt,
  loja: ShoppingBag,
  casos: GalleryHorizontal,
  cursos: GraduationCap,
  diagnosticos: ClipboardCheck,
  entrevista: Video,
  oportunidades: Briefcase,
  contactos: Users,
  organizacoes: Building2,
  trafego: Activity,
  aquisicao: Radar,
  inqueritos: ListChecks,
  news: Newspaper,
  linkedin: Megaphone,
  fila: Inbox,
  equipa: UserCog,
  auditoria: History,
  energia: Zap,
  gabinete: Landmark,
  conta: KeyRound,
  omega: Orbit,
  comando: Terminal,
  execucoes: ListTree,
  aprovacoes: ShieldCheck,
  integracoes: Plug,
  estado: ClipboardList,
  memoria: Brain,
} satisfies Record<string, LucideIcon>;

export interface Entrada {
  readonly href: string;
  readonly texto: string;
  readonly icone: keyof typeof ICONES;
}

export interface GrupoNav {
  readonly titulo: string;
  readonly entradas: readonly Entrada[];
}

/** `/admin` só é a página activa quando é exactamente ela; as outras contam os filhos. */
export function estaActiva(href: string, caminho: string): boolean {
  if (href === '/admin') return caminho === '/admin';
  return caminho === href || caminho.startsWith(`${href}/`);
}

/** O grupo da página actual: o que contém a entrada activa (ou o primeiro). */
export function grupoActivo(grupos: readonly GrupoNav[], caminho: string): GrupoNav | undefined {
  // A entrada mais específica ganha: `/admin` só conta quando é exactamente ela.
  return grupos.find((g) => g.entradas.some((e) => estaActiva(e.href, caminho)));
}

/**
 * NAV-TAR-01 — Navegação por tarefa: uma pílula escura com os seis grupos
 * (o activo em âmbar) e, por baixo, as secções do grupo activo em pílulas.
 * No telemóvel a pílula desliza na horizontal: são seis palavras curtas.
 */
export function AdminNav({ grupos: operacao, omega }: { grupos: readonly GrupoNav[]; omega?: readonly GrupoNav[] }) {
  const caminho = usePathname();
  const avancado = Boolean(omega?.length) && emOmega(caminho);
  const grupos = gruposDoModo(caminho, operacao, omega);
  const activo = grupoActivo(grupos, caminho);

  return (
    <nav aria-label="Secções da administração" className={cn('grid min-w-0 items-center gap-2', omega?.length ? 'grid-cols-[auto_minmax(0,1fr)]' : '')}>
      {omega?.length ? (
        <ul role="list" aria-label="Modo" className="flex shrink-0 items-center gap-1 rounded-full border border-[color:var(--border)] p-1">
          {[
            { href: '/admin', texto: 'Operação', on: !avancado },
            { href: BASE_OMEGA, texto: 'Modo avançado', on: avancado },
          ].map((m) => (
            <li key={m.href}>
              <Link
                href={m.href}
                aria-current={m.on ? 'true' : undefined}
                className={cn(
                  'flex min-h-10 items-center rounded-full px-3 text-sm whitespace-nowrap',
                  m.on ? 'bg-[#0b0a09] font-medium text-[#efe8da]' : 'text-[color:var(--muted)] hover:text-[color:var(--on-surface)]',
                )}
              >
                {m.texto}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <ul role="list" className="admin-pilula flex min-w-0 items-center gap-1 overflow-x-auto rounded-full bg-[#0b0a09] p-1 [scrollbar-width:none]">
        {grupos.map((g) => {
          const eActivo = g === activo;
          const destino = g.entradas[0]!.href;
          return (
            <li key={g.titulo} className="shrink-0">
              <Link
                href={destino}
                aria-current={eActivo ? 'true' : undefined}
                className={cn(
                  'flex min-h-10 items-center rounded-full px-4 text-sm whitespace-nowrap transition-colors',
                  eActivo ? 'bg-[#e9a35c] font-medium text-[#0b0a09]' : 'text-[#efe8da] hover:bg-white/10',
                )}
              >
                {g.titulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** As secções do grupo activo, em pílulas claras (só quando o grupo tem mais de uma). */
export function AdminSubNav({ grupos: operacao, omega }: { grupos: readonly GrupoNav[]; omega?: readonly GrupoNav[] }) {
  const caminho = usePathname();
  const grupos = gruposDoModo(caminho, operacao, omega);
  const activo = grupoActivo(grupos, caminho);
  if (!activo || activo.entradas.length < 2) return null;
  return (
    <nav aria-label={`Secções de ${activo.titulo}`}>
      <ul role="list" className="flex flex-wrap gap-2">
        {activo.entradas.map((e) => {
          const eActiva = estaActiva(e.href, caminho);
          const Icone = ICONES[e.icone];
          return (
            <li key={e.href}>
              <Link
                href={e.href}
                aria-current={eActiva ? 'page' : undefined}
                className={cn(
                  'flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm whitespace-nowrap',
                  eActiva
                    ? 'border-[#0b0a09] bg-[#0b0a09] font-medium text-[#efe8da]'
                    : 'border-[color:var(--border)] bg-[color:var(--surface-raised)] text-[color:var(--on-surface)] hover:border-[#0b0a09]/40',
                )}
              >
                <Icone aria-hidden className="size-4 shrink-0" />
                {e.texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
