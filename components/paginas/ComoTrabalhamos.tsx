import Link from 'next/link';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ProcessTimeline } from '@/components/sections/ProcessTimeline';
import { FlowDiagram } from '@/components/home/FlowDiagram';
import { ProofSection } from '@/components/sections/ProofSection';
import { FinalCta } from '@/components/sections/FinalCta';
import { COMO_TRABALHAMOS } from '@/content/i18n/como-trabalhamos';
import { conteudoDoInicio } from '@/content/i18n/inicio';
import type { Idioma } from '@/content/types';
import { ligacao } from '@/lib/i18n/rotas';
import { t } from '@/lib/i18n/texto';

/** A página «Como trabalhamos», nos dois idiomas. */
export function ComoTrabalhamos({ idioma, trilho }: { idioma: Idioma; trilho: React.ReactNode }) {
  const { processo: PROCESS, risco: RISK_REDUCTION, prova: PROOF, provaSecao: PROOF_SECTION } = conteudoDoInicio(idioma);
  const R = COMO_TRABALHAMOS.responsabilidades;
  const F = COMO_TRABALHAMOS.remate;

  return (
    <>
      <Section surface="deep" contour>
        {trilho}
        <SectionHeading as="h1" eyebrow={PROCESS.eyebrow} title={PROCESS.title} lead={PROCESS.lead} max="wide" />
        <ProcessTimeline nivelTitulo="h2" idioma={idioma} />
      </Section>

      <Section surface="light" bleed aria-label={t(COMO_TRABALHAMOS.fluxoAria, idioma)}>
        <FlowDiagram idioma={idioma} />
      </Section>

      <Section surface="tint" aria-labelledby="h-risco-ct">
        <SectionHeading id="h-risco-ct" eyebrow={RISK_REDUCTION.eyebrow} title={RISK_REDUCTION.title} lead={RISK_REDUCTION.body} max="wide" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {RISK_REDUCTION.points.map((p) => (
            <p key={p} className="border-l-2 border-[color:var(--accent)] pl-5 text-[color:var(--muted)]">
              {p}
            </p>
          ))}
        </div>
      </Section>

      <Section surface="light" aria-labelledby="h-resp-ct">
        <SectionHeading id="h-resp-ct" eyebrow={t(R.eyebrow, idioma)} title={t(R.titulo, idioma)} max="wide" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {R.pontos.map((p) => (
            <p key={p.pt} className="border-l-2 border-[color:var(--accent)] pl-5 text-[color:var(--muted)]">
              {t(p, idioma)}
            </p>
          ))}
        </div>
        <p className="mt-10 max-w-[60ch] text-[color:var(--muted)]">
          {t(F.antes, idioma)}{' '}
          <Link href={ligacao('/seguranca-qualidade', idioma).href} className="text-[color:var(--accent)] underline underline-offset-4">
            {t(F.seguranca, idioma)}
          </Link>
          {t(F.meio, idioma)}{' '}
          <Link href={ligacao('/solucoes/estabilizacao-e-evolucao', idioma).href} className="text-[color:var(--accent)] underline underline-offset-4">
            {t(F.estabilizacao, idioma)}
          </Link>
          .
        </p>
      </Section>

      <Section surface="tint" aria-labelledby="h-prova-ct">
        <SectionHeading id="h-prova-ct" eyebrow={PROOF_SECTION.eyebrow} title={PROOF_SECTION.title} lead={PROOF_SECTION.lead} max="wide" />
        <ProofSection items={PROOF} idioma={idioma} />
      </Section>

      <Section surface="deep" contour>
        <FinalCta idioma={idioma} />
      </Section>
    </>
  );
}
