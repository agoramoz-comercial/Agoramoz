import Link from 'next/link';
import { AdminHeading } from '@/components/admin/primitives';
import { BLOCOS, CADENCIA, FASES, PAINEIS } from '@/lib/admin/aeos';
import { requireStaff } from '@/lib/auth/session';

export const metadata = { title: 'Guia da consola' };

/**
 * GUIA-01 — Onboarding e manual da consola. Diz o que cada ecrã faz, por que
 * ordem se trabalha e o que acontece por trás (quem decide, o que é automático).
 * Os números do AEOS vêm do próprio registo, não estão escritos aqui.
 */

const PRIMEIROS = [
  { t: 'Leia esta página (10 min)', d: 'Fica a saber onde está cada coisa e o que é automático.', href: '#mapa' },
  { t: 'Abra «Hoje»', d: 'A lista do dia: o que precisa de si agora. Comece sempre por aqui.', href: '/admin' },
  { t: 'Peça uma missão a um agente', d: 'Em Operações, peça ao orquestrador um formulário estratégico e reveja o rascunho.', href: '/admin/operacoes' },
  { t: 'Percorra um lead até ao fim', d: 'Diagnóstico → Pipeline → Proposta → Agenda → Facturação.', href: '/admin/oportunidades' },
  { t: 'Configure a Loja', d: 'Preços confirmados + ficheiro de cada skill = botão PayPal visível.', href: '/admin/loja' },
  { t: 'Crie a sua primeira skill', d: 'Comece pelo modelo «Formulário estratégico» (nível 1).', href: '/admin/skills' },
];

const GRUPOS = [
  {
    g: 'Hoje',
    q: 'O que faço agora?',
    itens: [
      ['Início', 'Atalhos e estado geral.'],
      ['Guia', 'Este manual.'],
      ['Hoje', 'Tarefas do dia, leads novos, reuniões, aprovações pendentes.'],
      ['Agentes', 'Falar com os 24 agentes ZABATAINA (e CODEFORGE/WIE-X), sessão, aprovações e Orquestra n8n.'],
      ['Operações', 'Missões prontas: o que pedir aos agentes, o que entregam, o que aprova.'],
    ],
  },
  {
    g: 'Vender',
    q: 'Como transformo interesse em receita?',
    itens: [
      ['Pipeline', 'Oportunidades por fase, até «Ganho».'],
      ['Diagnósticos', 'Respostas do diagnóstico do site: cada uma é um lead.'],
      ['Propostas', 'Rascunho → revisão → envio → aceitação.'],
      ['Agenda', 'Reuniões marcadas pelo site (Cal.com) e pela equipa.'],
      ['Facturação', 'Fila «A facturar»: tudo o que foi ganho e ainda não foi facturado.'],
      ['Loja', 'Preços, ficheiros das skills e encomendas PayPal.'],
      ['Contactos · Organizações', 'O CRM: pessoas e empresas, com histórico.'],
    ],
  },
  {
    g: 'Publicar',
    q: 'O que mostro ao mundo?',
    itens: [
      ['Textos do site', 'Editar textos sem programar.'],
      ['LinkedIn', 'Publicações e agenda.'],
      ['News', 'Artigos do blog.'],
      ['Inquéritos', 'Formulários e resultados.'],
    ],
  },
  {
    g: 'Ensinar',
    q: 'O que ensinamos e empacotamos?',
    itens: [
      ['Cursos', 'Cursos e alunos.'],
      ['Skills', 'Criador de skills níveis 1–3 para todas as plataformas.'],
    ],
  },
  {
    g: 'Medir',
    q: 'Está a funcionar?',
    itens: [
      ['Painel', 'Indicadores do negócio.'],
      ['Tráfego & SEO', 'Visitas e pesquisa.'],
      ['Aquisição', 'De onde vêm os leads.'],
      ['Mapa AEOS', 'A empresa inteira, quem responde por quê e o que está pendente.'],
    ],
  },
  {
    g: 'Configurar',
    q: 'Quem pode o quê?',
    itens: [
      ['Equipa', 'Pessoas e papéis.'],
      ['Fila de envio', 'E-mails à espera.'],
      ['Auditoria', 'Registo de tudo o que foi alterado e por quem.'],
    ],
  },
];

const FLUXOS = [
  {
    t: 'Do lead ao dinheiro',
    passos: [
      'Visitante faz o diagnóstico no site',
      'Contacto + oportunidade criados (Contactos, Pipeline)',
      'Agente propõe prioridade (Hoje)',
      'Reunião (Agenda)',
      'Proposta (Propostas)',
      'Ganho (Pipeline)',
      'A facturar (Facturação)',
    ],
  },
  {
    t: 'Venda na Loja (automática)',
    passos: [
      'Cliente paga com PayPal',
      'Pagamento confirmado pelo servidor e pelo webhook',
      'Contacto + negócio «Ganho» no CRM',
      'E-mail com a skill (anexo + link 7 dias)',
      'Aparece em Facturação e em Loja → Encomendas',
    ],
  },
  {
    t: 'Pedir trabalho a um agente',
    passos: [
      'Operações ou Agentes: escrever o pedido',
      'O agente responde com análise e até 3 propostas',
      'Internas ficam «Registadas»; externas ficam «Precisa de aprovação»',
      'Admin aprova ou recusa (Agentes → Aprovações ou Mapa AEOS)',
    ],
  },
];

export default async function GuiaPage() {
  await requireStaff();
  return (
    <article className="max-w-4xl">
      <AdminHeading
        titulo="Guia da consola"
        descricao="Onboarding e manual: o que cada ecrã faz, por que ordem se trabalha e o que acontece sozinho. Para guardar em PDF, use Imprimir no browser."
      />

      <nav aria-label="Índice" className="mb-10 flex flex-wrap gap-2 text-sm">
        {[
          ['#comecar', '1. Primeiros passos'],
          ['#mapa', '2. Mapa da consola'],
          ['#fluxos', '3. Fluxos principais'],
          ['#agentes', '4. Agentes e operações'],
          ['#aeos', '5. Mapa AEOS'],
          ['#skills', '6. Skills'],
          ['#regras', '7. Regras de ouro'],
        ].map(([h, t]) => (
          <a key={h} href={h} className="rounded-full border border-[color:var(--border)] px-3 py-1 hover:bg-black/5">
            {t}
          </a>
        ))}
      </nav>

      <section id="comecar" className="scroll-mt-24">
        <h2 className="text-2xl tracking-[-0.02em]">1. Primeiros passos: o primeiro dia</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2">
          {PRIMEIROS.map((p, i) => (
            <li key={p.t} className="rounded-xl border border-[color:var(--border)] p-4">
              <Link href={p.href} className="font-medium underline-offset-4 hover:underline">
                {i + 1}. {p.t}
              </Link>
              <p className="mt-1 text-sm text-[color:var(--muted)]">{p.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="mapa" className="mt-14 scroll-mt-24">
        <h2 className="text-2xl tracking-[-0.02em]">2. Mapa da consola: seis grupos, uma pergunta cada</h2>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          A barra escura no topo mostra os grupos; por baixo aparecem as secções do grupo. Ctrl/⌘+K abre a paleta para saltar para qualquer ecrã. Cada pessoa só
          vê o que o seu papel permite.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {GRUPOS.map((g) => (
            <div key={g.g} className="rounded-xl border border-[color:var(--border)] p-4">
              <h3 className="font-medium">
                {g.g} <span className="font-normal text-[color:var(--muted)]">— {g.q}</span>
              </h3>
              <dl className="mt-2 grid gap-1 text-sm">
                {g.itens.map(([n, d]) => (
                  <div key={n}>
                    <dt className="inline font-medium">{n}: </dt>
                    <dd className="inline text-[color:var(--muted)]">{d}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section id="fluxos" className="mt-14 scroll-mt-24">
        <h2 className="text-2xl tracking-[-0.02em]">3. Fluxos principais: o que acontece por trás</h2>
        {FLUXOS.map((f) => (
          <div key={f.t} className="mt-5">
            <h3 className="font-medium">{f.t}</h3>
            <ol className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              {f.passos.map((p, i) => (
                <li key={p} className="flex items-center gap-2">
                  <span className="rounded-lg border border-[color:var(--border)] px-3 py-1.5">{p}</span>
                  {i < f.passos.length - 1 && <span aria-hidden>→</span>}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>

      <section id="agentes" className="mt-14 scroll-mt-24">
        <h2 className="text-2xl tracking-[-0.02em]">4. Agentes e operações: como pedir trabalho</h2>
        <ul className="mt-4 grid gap-2 text-sm">
          <li>
            <b>Operações</b> é o ponto de partida: missões prontas com quem faz, o que entrega e o que precisa de aprovação. Exemplo: «desenhar um formulário
            estratégico» cria um rascunho em Inquéritos.
          </li>
          <li>
            <b>Agentes</b> é a conversa livre: escolha o agente (ex.: AG-05 Mercado, AG-07 Finanças), escreva o pedido, receba análise com KPIs etiquetados e
            propostas de acção.
          </li>
          <li>
            <b>Etiquetas de verdade</b>: VERIFIED (confirmado com fonte), ESTIMATE (cálculo), ASSUMPTION (pressuposto), HYPOTHESIS (a testar), UNKNOWN (não se
            sabe). Nunca trate uma ESTIMATE como facto.
          </li>
          <li>
            <b>Orquestra</b> (dentro de Agentes): rotinas n8n criadas sempre inactivas e com um passo de aprovação humana antes de enviar, publicar ou mexer em
            dinheiro.
          </li>
          <li>
            <b>Agentes de nível 3</b> (piloto: AG-01 Orquestrador, AG-07 Finanças, AG-15 Vendas): antes de responder, escolhem as suas ferramentas (pipeline,
            facturação, loja, calculadoras financeiras, pesquisa) e lêem só as secções do seu módulo ZABATAINA de que precisam. Na resposta, abra «Nível 3» para
            ver o que chamaram e leram. Nenhuma ferramenta escreve ou envia.
          </li>
        </ul>
      </section>

      <section id="aeos" className="mt-14 scroll-mt-24">
        <h2 className="text-2xl tracking-[-0.02em]">5. Mapa AEOS: para que serve e como o usar</h2>
        <p className="mt-2 text-sm">
          AEOS = <i>AGORAMOZ Enterprise Operating System</i>. É o desenho da empresa inteira: {BLOCOS.length} blocos de funções, {PAINEIS.length} painéis de
          gestão, {FASES.length} fases de implementação e uma cadência de reuniões. No leque, cada bloco mostra os agentes que o servem e as acções pendentes.
        </p>
        <h3 className="mt-5 font-medium">Três usos práticos</h3>
        <ol className="mt-2 grid gap-2 text-sm">
          <li>
            <b>1. «Quem trata disto?»</b> Abra o bloco (ex.: Finanças e Administração) e veja os agentes responsáveis; clique num para lhe fazer uma pergunta.
          </li>
          <li>
            <b>2. «O que está à espera de mim?»</b> As acções propostas pelos agentes aparecem no leque; o admin aprova ou recusa ali mesmo.
          </li>
          <li>
            <b>3. «Em que fase estamos?»</b> As fases dizem o que construir em cada período e o critério para passar à seguinte.
          </li>
        </ol>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[color:var(--border)] p-4 text-sm">
            <h3 className="font-medium">Fases</h3>
            <ul className="mt-2 grid gap-1">
              {FASES.map((f) => (
                <li key={f.nome}>
                  <b>{f.nome}</b> ({f.prazo}) <span className="text-[color:var(--muted)]">— passa quando: {f.gate}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-[color:var(--border)] p-4 text-sm">
            <h3 className="font-medium">Cadência</h3>
            <ul className="mt-2 grid gap-1">
              {CADENCIA.map((c) => (
                <li key={c.quando}>
                  <b>{c.quando}</b> ({c.duracao}) <span className="text-[color:var(--muted)]">— {c.foco}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Link href="/admin/aeos" className="mt-4 inline-block text-sm font-medium underline underline-offset-4">
          Abrir o Mapa AEOS →
        </Link>
      </section>

      <section id="skills" className="mt-14 scroll-mt-24">
        <h2 className="text-2xl tracking-[-0.02em]">6. Skills: os três níveis</h2>
        <ul className="mt-4 grid gap-2 text-sm">
          <li>
            <b>Nível 1 — quando usar.</b> Nome e descrição. O agente lê-os sempre e decide sozinho se a skill entra.
          </li>
          <li>
            <b>Nível 2 — como fazer.</b> Instruções, passos, regras e exemplos (o corpo do SKILL.md). Só carregam quando a skill entra.
          </li>
          <li>
            <b>Nível 3 — com que ferramentas.</b> Referências, scripts e modelos que o agente lê ou executa só no passo que precisa.
          </li>
          <li>
            O{' '}
            <Link href="/admin/skills" className="underline">
              Criador
            </Link>{' '}
            gera o pacote para Claude, Cursor, Copilot, Windsurf, AGENTS.md (Codex, Gemini CLI…), Lovable e Base44. Teste cada skill com 3 pedidos reais antes
            de a vender na Loja.
          </li>
        </ul>
      </section>

      <section id="regras" className="mt-14 scroll-mt-24 rounded-xl bg-[#0b0a09] p-6 text-white">
        <h2 className="text-2xl tracking-[-0.02em]">7. Regras de ouro</h2>
        <ul className="mt-4 grid gap-2 text-sm text-white/85">
          <li>Os agentes propõem; as pessoas decidem. Enviar, publicar, cobrar ou apagar precisa sempre de aprovação.</li>
          <li>Nada de números inventados: cada valor tem fonte ou etiqueta.</li>
          <li>Tudo o que se altera fica em Auditoria, com nome e hora.</li>
          <li>Dados de clientes ficam na consola: nunca em e-mails pessoais, chats públicos ou no código.</li>
        </ul>
      </section>
    </article>
  );
}
