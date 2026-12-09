import Link from 'next/link';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SplitHeading } from '@/components/motion/SplitHeading';
import { Founders } from '@/components/sections/Founders';
import { ProcessTimeline } from '@/components/sections/ProcessTimeline';
import { FinalCta } from '@/components/sections/FinalCta';
import { ProblemGrid } from '@/components/sections/ProblemGrid';
import { conteudoDoInicio } from '@/content/i18n/inicio';
import { SOBRE } from '@/content/i18n/sobre';
import type { Idioma } from '@/content/types';
import { ligacao } from '@/lib/i18n/rotas';
import { t } from '@/lib/i18n/texto';

/** A página «Sobre», nos dois idiomas: método, princípios, fundadores e processo. */
export function Sobre({ idioma, trilho }: { idioma: Idioma; trilho: React.ReactNode }) {
  const { fundadores, processo, risco } = conteudoDoInicio(idioma);
  return (
    <>
      <Section surface="deep" contour>
        {trilho}
        <div className="rule flex items-baseline gap-4 pt-6">
          <span className="rule-label text-[color:var(--muted)]">01</span>
          <span className="rule-label text-[color:var(--accent)]">{t(SOBRE.etiqueta, idioma)}</span>
        </div>
        <SplitHeading
          as="h1"
          className="mt-10 max-w-[19ch] text-[length:var(--text-display)] leading-[var(--leading-display)] font-bold tracking-[var(--tracking-display)]"
        >
          {t(SOBRE.titulo, idioma)}
        </SplitHeading>
        <p className="mt-10 max-w-[56ch] text-[length:var(--text-lead)] text-[color:var(--muted)]">{t(SOBRE.lead, idioma)}</p>
        <div className="rule mt-16 grid gap-12 pt-10 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <h2 className="font-display text-[length:var(--text-h3)] font-semibold">{t(SOBRE.fazemosTitulo, idioma)}</h2>
            <p className="mt-3 text-[color:var(--muted)]">{t(SOBRE.fazemos, idioma)}</p>
          </div>
          <div>
            <h2 className="font-display text-[length:var(--text-h3)] font-semibold">{t(SOBRE.naoFazemosTitulo, idioma)}</h2>
            <p className="mt-3 text-[color:var(--muted)]">
              {t(SOBRE.naoFazemos, idioma)} {t(SOBRE.prova, idioma)} {t(SOBRE.objecoes, idioma)}{' '}
              <Link href={ligacao('/faq', idioma).href} className="text-[color:var(--accent)] underline underline-offset-4">
                {t(SOBRE.faq, idioma)}
              </Link>
              .
            </p>
          </div>
          <div>
            <h2 className="font-display text-[length:var(--text-h3)] font-semibold">{t(SOBRE.operamosTitulo, idioma)}</h2>
            <p className="mt-3 text-[color:var(--muted)]">{t(SOBRE.operamos, idioma)}</p>
          </div>
        </div>
      </Section>

      <Section surface="tint" aria-labelledby="h-principios">
        <SectionHeading
          id="h-principios"
          eyebrow={t(SOBRE.principiosTitulo, idioma)}
          title={t(SOBRE.principiosSubtitulo, idioma)}
          lead={t(SOBRE.comoMedimos, idioma)}
          max="wide"
        />
        <ProblemGrid items={SOBRE.principios.map((p) => ({ title: t(p.title, idioma), body: t(p.body, idioma) }))} />
      </Section>

      <Section surface="light" aria-labelledby="h-founders">
        <SectionHeading id="h-founders" eyebrow={fundadores.eyebrow} title={fundadores.title} />
        <Founders idioma={idioma} />
      </Section>

      <Section surface="tint" aria-labelledby="h-processo-sobre">
        <SectionHeading id="h-processo-sobre" eyebrow={processo.eyebrow} title={processo.title} lead={processo.lead} />
        <ProcessTimeline idioma={idioma} />
      </Section>

      <Section surface="dark" aria-labelledby="h-risco-sobre">
        <SectionHeading id="h-risco-sobre" eyebrow={risco.eyebrow} title={risco.title} lead={risco.body} max="wide" />
      </Section>

      <Section surface="deep" contour>
        <FinalCta idioma={idioma} />
      </Section>
    </>
  );
}
