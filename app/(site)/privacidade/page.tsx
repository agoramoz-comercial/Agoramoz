import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SITE } from '@/content/site';
import { buildMetadata } from '@/lib/seo/site';

export const metadata: Metadata = buildMetadata({
  title: 'Política de privacidade',
  description: 'Como a AGORAMOZ trata os dados submetidos através deste website.',
  path: '/privacidade',
});

const BLOCKS = [
  {
    h: 'Que dados recolhemos',
    p: 'Apenas os dados que submete voluntariamente no formulário de diagnóstico: nome, email profissional, contacto telefónico, empresa, país, setor, dimensão da equipa, website, descrição do processo a melhorar, prazo de decisão, faixa de investimento indicativa e o seu papel na decisão.',
  },
  {
    h: 'Para que os usamos',
    p: 'Exclusivamente para responder ao seu pedido, preparar o diagnóstico e dar seguimento comercial ao assunto que submeteu. Não vendemos, alugamos nem partilhamos os seus dados com terceiros para fins de marketing.',
  },
  {
    h: 'Durante quanto tempo',
    p: 'Mantemos os dados enquanto o contacto comercial estiver ativo e pelo período necessário ao cumprimento de obrigações legais aplicáveis. Pode pedir a eliminação a qualquer momento.',
  },
  {
    h: 'Os seus direitos',
    p: 'Pode solicitar acesso, correção, oposição, limitação ou eliminação dos seus dados. Em Portugal aplicam-se os direitos previstos no RGPD; no Brasil, os previstos na LGPD. Para exercer qualquer um destes direitos, escreva-nos.',
  },
  {
    h: 'Cookies e medição',
    p: 'Este website não utiliza cookies, nem de publicidade nem de perfilagem, nem scripts de medição de terceiros. Medimos que páginas são vistas, de onde chegam as visitas (o site de origem, nunca o endereço completo), o país, o tipo de ecrã, o tempo em que a página esteve visível e até onde foi lida. Para juntar as páginas de uma mesma visita, o nosso servidor calcula um resumo criptográfico do endereço IP e do navegador com um segredo que muda todos os dias; o endereço IP e o navegador não são guardados, e o resumo não permite identificar quem visitou nem seguir a mesma pessoa de um dia para o outro. Nada fica guardado no seu dispositivo para este fim. Se o seu browser enviar o sinal Global Privacy Control, não medimos nada.',
  },
  {
    h: 'Gostos e publicidade no AGORAMOZ News',
    p: 'Para contar um gosto por pessoa e medir quantas pessoas viram ou clicaram cada anúncio, o seu browser guarda um código aleatório (localStorage), criado no próprio browser e sem qualquer ligação ao seu nome, email ou conta. O servidor nunca guarda esse código: guarda apenas um resumo criptográfico (hash) dele, diferente para cada artigo e para cada anúncio, que não permite seguir a sua leitura de página para página. Pode apagá-lo a qualquer momento limpando os dados do site no browser. Os anúncios não usam cookies nem scripts de terceiros: o clique passa pelo nosso servidor, que o conta e encaminha para a página anunciada.',
  },
  {
    h: 'Enquadramento, marcação e WhatsApp',
    p: 'Depois do diagnóstico enviamos o enquadramento em PDF para o seu email e mostramos um link para o descarregar: o link é pessoal, não leva o seu nome nem o email, e expira em 14 dias. A marcação da conversa é feita no calendário do Cal.com dentro desta página; só recebemos do Cal.com a data, a hora e uma referência que liga a marcação ao seu pedido. O botão de WhatsApp apenas abre a conversa com a nossa equipa e uma mensagem pronta: é a própria pessoa que decide enviar. Também medimos visitas com o Vercel Web Analytics, sem cookies e através do nosso próprio domínio.',
  },
  {
    h: 'Segurança',
    p: 'Os dados submetidos são transmitidos por ligação cifrada. O acesso interno é limitado às pessoas que precisam dele para responder ao seu pedido.',
  },
];

export default function PrivacidadePage() {
  return (
    <Section surface="light">
        <Breadcrumbs items={[{ name: 'Início', path: '/' }, { name: 'Política de privacidade', path: '/privacidade' }]} className="mb-10" />

      <SectionHeading
        as="h1"
        eyebrow="Privacidade"
        title="Como tratamos os seus dados."
        lead="Este documento descreve o tratamento dos dados submetidos através deste website. É deliberadamente curto: recolhemos pouco e usamo-lo para uma coisa só."
      />
      <div className="mt-12 max-w-[46rem] space-y-9">
        {BLOCKS.map((b) => (
          <section key={b.h}>
            <h2 className="font-display text-[length:var(--text-h3)]">{b.h}</h2>
            <p className="mt-3 text-[color:var(--muted)]">{b.p}</p>
          </section>
        ))}
        <section>
          <h2 className="font-display text-[length:var(--text-h3)]">Contacto</h2>
          <p className="mt-3 text-[color:var(--muted)]">
            Para qualquer questão sobre o tratamento dos seus dados:{' '}
            <a href={`mailto:${SITE.email}`} className="text-[color:var(--accent)] underline underline-offset-4">
              {SITE.email}
            </a>
          </p>
        </section>
      </div>
    </Section>
  );
}
