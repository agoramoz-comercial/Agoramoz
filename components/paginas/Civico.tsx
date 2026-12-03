import Image from 'next/image';
import Link from 'next/link';
import { Atalhos, Compositor, ConsultaProvider, Conversa } from '@/components/civico/Consulta';
import { SplitHeading } from '@/components/motion/SplitHeading';
import { FaqJsonLd } from '@/components/seo/JsonLd';
import { Accordion } from '@/components/ui/Accordion';
import { Button } from '@/components/ui/Button';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { CIVICO, LEI, MARCA_CIVICO } from '@/content/civico';
import { CHROME } from '@/content/i18n/chrome';

/**
 * AGORAMOZ Cívico.
 *
 * A lógica é a do portal cívico (`fonte-clara-source-guide.lovable.app`) — uma
 * pergunta entra, uma resposta com fontes sai, pelo motor Lovable. O que muda
 * é a página: o desenho é o do AGORAMOZ, a pergunta faz-se logo no hero (no
 * original estava atrás de um ecrã de boas-vindas em quatro passos), as fontes
 * de cada resposta ficam numeradas com o domínio à vista, e saem as promessas
 * que o original não podia provar (números de documentos, tempos, poupanças e
 * um depoimento sem autor).
 *
 * `activo` vem da rota: com o motor desligado, a página apresenta-se e o
 * campo fica desligado, a dizer porquê — nada é simulado.
 *
 * O trilho vem da rota, como nas outras páginas.
 */

/** As três leis com texto oficial na secção «Leis» (D-47). */
const LEIS_NA_PAGINA = [
  { titulo: 'Lei do Trabalho', href: '/civico/lei/trabalho' },
  { titulo: 'Lei das Sucessões', href: '/civico/lei/sucessoes' },
  { titulo: 'Lei da Família', href: '/civico/lei/familia' },
] as const;

export function Civico({
  activo,
  partilhaPorLigacao = false,
  trilho,
}: {
  activo: boolean;
  partilhaPorLigacao?: boolean;
  trilho: React.ReactNode;
}) {
  const faq = CIVICO.faq.map((f) => ({ q: f.q, a: f.a }));

  return (
    <ConsultaProvider activo={activo} partilhaPorLigacao={partilhaPorLigacao}>
      <FaqJsonLd items={faq} path="/civico" />

      <Section surface="deep" className="civico-cena relative overflow-hidden print:hidden">
        {trilho}
        {/* Ecrã de entrada: orbe, saudação, campo em vidro e três atalhos (só apresentação). */}
        <div className="relative mx-auto flex max-w-[52rem] flex-col items-center pt-4 text-center">
          <div aria-hidden className="civico-orbe" />
          <Image
            src="/marca/agoramoz-civico.png"
            alt={MARCA_CIVICO}
            width={900}
            height={491}
            priority
            className="relative mt-6 h-auto w-28 sm:w-32"
          />
          <p className="rule-label mt-8 text-[color:var(--muted)]">
            {CIVICO.eyebrow} · <span className="text-[color:var(--accent)]">{MARCA_CIVICO}</span>
          </p>
          <SplitHeading
            as="h1"
            trigger="load"
            className="mt-4 max-w-[20ch] text-[length:var(--text-h1)] leading-[var(--leading-display)] font-bold tracking-[var(--tracking-display)]"
          >
            {CIVICO.titulo}
          </SplitHeading>
          <p className="mt-5 max-w-[54ch] text-[color:var(--muted)]">{CIVICO.promessa}</p>
        </div>

        <div className="relative mx-auto mt-10 grid max-w-[52rem] gap-4">
          <div className="civico-vidro p-5 text-left sm:p-7">
            <Compositor />
          </div>
          <Atalhos />
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CIVICO.ficha.map((f) => (
              <div key={f.rotulo} className="civico-atalho p-3 text-left">
                <dt className="rule-label text-[color:var(--muted)]">{f.rotulo}</dt>
                <dd className="mt-1 text-sm font-medium">{f.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>

      <Section surface="deep" aria-label="Consulta e temas" className="civico-cena">
        <Conversa />
      </Section>

      <Section surface="tint" aria-labelledby="h-civico-passos" className="print:hidden">
        <SectionHeading id="h-civico-passos" eyebrow={CIVICO.passosEyebrow} title={CIVICO.passosTitulo} max="wide" />
        <ol className="mt-12 grid gap-px bg-[color:var(--border)] md:grid-cols-3">
          {CIVICO.passos.map((p, i) => (
            <li key={p.titulo} className="bg-[color:var(--surface)] p-6 sm:p-8">
              <span className="numeral chrome-text block text-[length:var(--text-numeral)]">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-6 text-lg font-bold">{p.titulo}</h3>
              <p className="mt-3 text-sm text-[color:var(--muted)]">{p.corpo}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section surface="light" aria-labelledby="h-civico-limites" className="print:hidden">
        <SectionHeading id="h-civico-limites" eyebrow={CIVICO.limitesEyebrow} title={CIVICO.limitesTitulo} max="wide" />
        <div className="mt-12 grid gap-x-16 gap-y-12 md:grid-cols-2">
          {[
            { titulo: CIVICO.eTitulo, itens: CIVICO.e, marca: '+' },
            { titulo: CIVICO.naoETitulo, itens: CIVICO.naoE, marca: '−' },
          ].map((coluna) => (
            <div key={coluna.titulo}>
              <h3 className="text-2xl font-bold tracking-[var(--tracking-heading)]">{coluna.titulo}</h3>
              <ul className="mt-5" role="list">
                {coluna.itens.map((item) => (
                  <li key={item} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2 border-t border-[color:var(--hairline)] py-4">
                    <span aria-hidden className="font-techno text-[color:var(--muted)]">
                      {coluna.marca}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 border border-dashed border-[color:var(--border)] bg-[color:var(--surface-raised)] p-6 sm:p-9">
          <h3 className="text-xl font-bold tracking-[var(--tracking-heading)]">{CIVICO.privacidadeTitulo}</h3>
          <ol className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-3" role="list">
            {CIVICO.privacidade.map((p, i) => (
              <li key={p} className="text-sm text-[color:var(--muted)]">
                <span aria-hidden className="font-techno mb-3 block tabular-nums text-[color:var(--on-surface)]">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {p}
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm">
            <Link href="/privacidade" className="underline underline-offset-4">
              Política de privacidade
            </Link>
          </p>
        </div>
      </Section>

      <Section surface="light" aria-labelledby="h-civico-leis" className="print:hidden">
        <SectionHeading id="h-civico-leis" eyebrow={LEI.eyebrow} title={LEI.indiceTitulo} lead={LEI.indiceLead} max="wide" />
        <ul role="list" className="mt-10 grid gap-4 md:grid-cols-3">
          {LEIS_NA_PAGINA.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="flex min-h-11 items-center justify-between gap-3 border border-[color:var(--border)] px-5 py-4 hover:bg-[color:var(--surface-raised)]"
              >
                <span>{l.titulo}</span>
                <span aria-hidden>→</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section surface="tint" aria-labelledby="h-civico-faq" className="print:hidden">
        <SectionHeading id="h-civico-faq" eyebrow={CIVICO.faqEyebrow} title={CIVICO.faqTitulo} max="wide" />
        <div className="mt-12 max-w-[52rem]">
          <Accordion items={faq} />
        </div>
      </Section>

      <Section surface="deep" contour aria-labelledby="h-civico-org" className="print:hidden">
        <SplitHeading
          as="h2"
          id="h-civico-org"
          className="max-w-[18ch] text-[length:var(--text-h1)] leading-[var(--leading-display)] font-bold tracking-[var(--tracking-display)]"
        >
          {CIVICO.orgTitulo}
        </SplitHeading>
        <div className="rule mt-14 grid gap-10 pt-8 md:grid-cols-12 md:gap-8">
          <p className="text-[length:var(--text-lead)] text-[color:var(--muted)] md:col-span-6">{CIVICO.orgCorpo}</p>
          <div className="flex flex-col gap-3 sm:flex-row md:col-span-6 md:justify-end">
            <Button asChild size="lg">
              <Link href="/diagnostico">
                {CHROME.ctaPrimario.pt}
                <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">
                  →
                </span>
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={CIVICO.orgHref}>{CIVICO.orgCta}</Link>
            </Button>
          </div>
        </div>
      </Section>
    </ConsultaProvider>
  );
}
