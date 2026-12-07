import Link from 'next/link';
import { ArrowUpRight, CircleCheck, CircleDashed } from 'lucide-react';
import { MesaComercial } from '@/components/admin/inicio/MesaComercial';
import { PassosOnboarding, type Passo } from '@/components/admin/inicio/PassosOnboarding';
import { motorDisponivel } from '@/lib/admin/agentes-motor';
import { createSessionClient } from '@/lib/auth/client';
import { requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { crmOperacional } from '@/lib/crm/activacao';
import { saudacao } from '@/lib/crm/hoje';
import { lerOportunidades, lerProximasReunioes } from '@/lib/crm/leitura';
import { calcularMesa } from '@/lib/crm/mesa';
import { followUpsDevidos, priorizar } from '@/lib/crm/prioridade';
import { Prioridades } from '@/components/admin/inicio/Prioridades';
import { n8nLigado } from '@/lib/orquestra/n8n';
import { listarPropostas } from '@/lib/propostas/leitura';
import { motorPropostasLigado } from '@/lib/propostas/ia/motor';
import { cn } from '@/lib/utils/cn';

export const metadata = { title: 'Início' };

async function agora(): Promise<Date> {
  return new Date(Date.now());
}

const PASSOS_COMERCIAL: readonly Passo[] = [
  { id: 'conta', titulo: 'Escolher a sua palavra-passe', texto: 'Já feito ao entrar: a provisória deixa de servir.', href: '/admin/conta', accao: 'Conta' },
  {
    id: 'pipeline',
    titulo: 'Conhecer o pipeline',
    texto: 'As suas oportunidades por fase. Filtre por «Minhas» e abra uma.',
    href: '/admin/oportunidades?vista=minhas',
    accao: 'Pipeline',
  },
  {
    id: 'accao',
    titulo: 'Marcar a próxima acção',
    texto: 'Cada oportunidade aberta tem uma próxima acção com data. É o que a mesa usa.',
    href: '/admin/oportunidades?vista=minhas',
    accao: 'Abrir',
  },
  { id: 'contactos', titulo: 'Contactos e organizações', texto: 'Quem é quem em cada cliente, com o histórico.', href: '/admin/contactos', accao: 'Contactos' },
  {
    id: 'proposta',
    titulo: 'Criar uma proposta com IA',
    texto: 'Dê a empresa, o site, o que o cliente precisa e o preço: a IA escreve o resto.',
    href: '/admin/propostas/ia',
    accao: 'Criar',
  },
  {
    id: 'pdf',
    titulo: 'Rever e descarregar o PDF',
    texto: 'Edite no editor, guarde a versão e descarregue o PDF editorial.',
    href: '/admin/propostas',
    accao: 'Propostas',
  },
  { id: 'reuniao', titulo: 'Ver as reuniões da semana', texto: 'A agenda com as reuniões ligadas às oportunidades.', href: '/admin/agenda', accao: 'Agenda' },
];

const PASSOS_ADMIN: readonly Passo[] = [
  { id: 'visao', titulo: 'Ler a visão geral', texto: 'O estado de cada parte do sistema, logo abaixo.', href: '/admin/inicio#sistema', accao: 'Ver' },
  {
    id: 'equipa',
    titulo: 'Dar acesso à equipa',
    texto: 'Papel «Comercial» para colaboradores: vêem só CRM, propostas e reuniões.',
    href: '/admin/equipa',
    accao: 'Equipa',
  },
  { id: 'hoje', titulo: 'Rotina diária no «Hoje»', texto: 'A semana em linha do tempo, o que está atrasado e o funil.', href: '/admin', accao: 'Hoje' },
  {
    id: 'propostas',
    titulo: 'Propostas com IA',
    texto: 'A IA escreve; preços, citações e ROI são conferidos no código.',
    href: '/admin/propostas/ia',
    accao: 'Criar',
  },
  {
    id: 'agentes',
    titulo: 'Orquestrar os agentes',
    texto: 'Um líder cria subagentes e propõe automações n8n; tudo com aprovação.',
    href: '/admin/agentes',
    accao: 'Workspace',
  },
  {
    id: 'site',
    titulo: 'Site, tráfego e SEO',
    texto: 'Textos do site, visitas por página, de onde vêm e onde param.',
    href: '/admin/trafego',
    accao: 'Tráfego',
  },
  { id: 'auditoria', titulo: 'Rever a auditoria', texto: 'Quem fez o quê na consola.', href: '/admin/auditoria', accao: 'Auditoria' },
];

/**
 * ONB-01 + MESA-01 — O início de cada pessoa na consola.
 * - Administração: visão geral do sistema (o que está ligado, por ligar), os
 *   primeiros passos e a mesa comercial da equipa toda.
 * - Comercial: os primeiros passos do seu trabalho (CRM, propostas, reuniões)
 *   e a sua mesa comercial, só com as oportunidades de que é dona.
 */
export default async function InicioPage() {
  const sessao = await requireStaff();
  const sb = await createSessionClient();
  const instante = await agora();
  const activo = (await crmOperacional(sb)) === true;
  const comercial = sessao.papel === 'comercial';
  const [lido, reunioes, propostas] = await Promise.all([lerOportunidades(sb, {}, activo), lerProximasReunioes(sb, instante), listarPropostas(sb)]);
  const todas = lido?.itens ?? [];
  const minhas = comercial ? todas.filter((o) => o.owner_id === sessao.userId) : todas;
  const ids = new Set(minhas.map((o) => o.id));
  const linhas = propostas.estado === 'ok' ? propostas.dados.itens : [];
  const props = comercial ? linhas.filter((p) => p.dealId && ids.has(p.dealId)) : linhas;
  const mesa = calcularMesa(minhas, props, instante);
  const ranking = priorizar(minhas, props, instante);
  const followUps = followUpsDevidos(minhas, instante);
  const reunioesVisiveis = comercial ? reunioes.filter((r) => r.oportunidade && ids.has(r.oportunidade.id)) : reunioes;

  const env = serverEnv();
  const motor = motorDisponivel(env);
  const sistema = [
    { area: 'Website', estado: true, texto: 'Páginas públicas, diagnóstico e formulário', href: '/admin/site' },
    { area: 'Tráfego & SEO', estado: env.ANALYTICS_PERSISTENCE === 'on', texto: 'Vistas por página, fontes e percursos', href: '/admin/trafego' },
    { area: 'CRM', estado: activo, texto: 'Pipeline, contactos, organizações', href: '/admin/oportunidades' },
    { area: 'Propostas com IA', estado: motorPropostasLigado(), texto: `Motor: ${env.PROPOSTAS_ENGINE}`, href: '/admin/propostas/ia' },
    { area: 'Reuniões (Cal)', estado: env.SCHEDULING === 'cal', texto: 'Marcação online ligada às oportunidades', href: '/admin/agenda' },
    { area: 'Agentes', estado: Boolean(motor), texto: motor ? `Motor: ${motor}` : 'Sem motor', href: '/admin/agentes' },
    { area: 'Automações n8n', estado: n8nLigado(env), texto: n8nLigado(env) ? 'Ligado' : 'Modo simulado (JSON)', href: '/admin/agentes#orquestra' },
    { area: 'Alertas de leads', estado: env.ALERTA_LEADS === 'on', texto: 'Aviso à equipa quando entra um lead', href: '/admin/fila' },
    { area: 'News', estado: env.NEWS_BLOG === 'on', texto: `Motor: ${env.NEWS_ENGINE}`, href: '/admin/news' },
    { area: 'Inquéritos', estado: env.SURVEYS === 'on', texto: 'Inquéritos públicos', href: '/admin/inqueritos' },
    { area: 'Cursos', estado: env.CURSOS_ENGINE !== 'off', texto: `Motor: ${env.CURSOS_ENGINE}`, href: '/admin/cursos' },
    {
      area: 'ERP',
      estado: env.ERP_PROVIDER !== 'off',
      texto: env.ERP_PROVIDER === 'off' ? 'Por ligar: CRM interno' : 'Configurado',
      href: '/admin/facturacao',
    },
  ];
  const ligados = sistema.filter((s) => s.estado).length;

  return (
    <div className="space-y-8 text-[#0b0a09]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#5e5d59]">{comercial ? 'Bem-vinda à consola AGORAMOZ' : 'Consola AGORAMOZ · visão geral'}</p>
          <h1 className="mt-1 text-[clamp(2.25rem,1.5rem+2.6vw,3.75rem)] leading-none font-medium tracking-[-0.04em]">
            {saudacao(instante)}, {sessao.nome.split(/\s+/)[0]}
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-[#5e5d59]">
            {comercial
              ? 'O seu espaço tem três áreas: o CRM (pipeline, contactos e organizações), as propostas e as reuniões. Comece pelos primeiros passos.'
              : 'Tudo o que o site e a consola têm, o que está ligado e o que falta, e a mesa comercial da equipa.'}
          </p>
        </div>
        {comercial ? (
          <nav aria-label="As suas áreas" className="flex flex-wrap gap-2">
            {[
              { t: 'CRM', h: '/admin/oportunidades' },
              { t: 'Propostas', h: '/admin/propostas' },
              { t: 'Reuniões', h: '/admin/agenda' },
            ].map((a) => (
              <Link key={a.h} href={a.h} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0b0a09] px-5 text-sm text-white">
                {a.t} <ArrowUpRight className="size-4" />
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <MesaComercial mesa={mesa} reunioes={reunioesVisiveis} ambito={comercial ? 'As suas oportunidades' : 'Toda a equipa'} />
        <PassosOnboarding chave={`onboarding:${sessao.userId}`} passos={comercial ? PASSOS_COMERCIAL : PASSOS_ADMIN} />
      </div>

      <Prioridades ranking={ranking} followUps={followUps} />

      {lido === null ? <p className="text-sm text-[#8a2a1c]">Não foi possível ler as oportunidades agora.</p> : null}

      {!comercial ? (
        <section id="sistema" aria-labelledby="titulo-sistema" className="rounded-[34px] bg-[#5e5d59] p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-white">
            <h2 id="titulo-sistema" className="text-2xl tracking-[-0.02em]">
              Visão geral do sistema
            </h2>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs">
              {ligados} de {sistema.length} ligados
            </span>
          </div>
          <ul className="grid gap-2 rounded-[26px] bg-[#e7e6e0] p-3 sm:grid-cols-2 xl:grid-cols-4">
            {sistema.map((s) => (
              <li key={s.area}>
                <Link href={s.href} className="flex h-full items-start gap-3 rounded-[20px] bg-white p-4 hover:bg-[#f7f6f2]">
                  {s.estado ? (
                    <CircleCheck className="mt-0.5 size-5 shrink-0 text-[#1f6b33]" />
                  ) : (
                    <CircleDashed className="mt-0.5 size-5 shrink-0 text-[#8a8984]" />
                  )}
                  <span className="min-w-0">
                    <span className="block text-sm">{s.area}</span>
                    <span className={cn('block text-xs', s.estado ? 'text-[#5e5d59]' : 'text-[#8a2a1c]')}>{s.estado ? s.texto : `Por ligar · ${s.texto}`}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
