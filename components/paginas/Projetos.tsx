import Link from 'next/link';
import { Portfolio } from '@/components/projetos/Portfolio';
import { Render } from '@/components/projetos/Render';
import { SubmeterTerreno } from '@/components/projetos/SubmeterTerreno';
import { FinalCta } from '@/components/sections/FinalCta';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { PROJETOS } from '@/content/i18n/projetos';
import { DEMO_DISCLAIMER, DEMO_DISCLAIMER_EN, type Idioma } from '@/content/types';
import { ligacao } from '@/lib/i18n/rotas';
import { t } from '@/lib/i18n/texto';

/**
 * Hub dos projetos — DEMONSTRAÇÃO TerraBuild (D-41), nos dois idiomas.
 * Portfolio, Render e SubmeterTerreno são componentes partilhados só em português.
 */
export function Projetos({ idioma, trilho }: { idioma: Idioma; trilho: React.ReactNode }) {
  const fazenda = ligacao('/projetos/fazenda-inteligente-001', idioma).href;
  const aviso = idioma === 'pt' ? DEMO_DISCLAIMER : DEMO_DISCLAIMER_EN;

  return (
    <>
      <Section surface="deep" contour>
        {trilho}
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <Badge variant="conceptual">{t(PROJETOS.selo, idioma)}</Badge>
          <span className="rule-label text-[color:var(--muted)]">AGORAMOZ TerraBuild</span>
        </div>
        <SectionHeading as="h1" eyebrow={t(PROJETOS.eyebrow, idioma)} title={t(PROJETOS.titulo, idioma)} lead={t(PROJETOS.lead, idioma)} max="wide" />
        <p className="mt-8 max-w-[62ch] border-l-2 border-[color:var(--color-energy-500)] pl-4 text-sm text-[color:var(--muted)]">
          {aviso} {t(PROJETOS.aviso, idioma)}
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button asChild size="lg">
            <Link href={`${fazenda}#gemeo-3d`}>{t(PROJETOS.explorar3d, idioma)}</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={`${fazenda}#construtor`}>{t(PROJETOS.simular, idioma)}</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={`${fazenda}#marcos`}>{t(PROJETOS.verCapital, idioma)}</Link>
          </Button>
          <SubmeterTerreno />
        </div>
        <Render qual="aerea" className="mt-14" sizes="(min-width: 1280px) 1200px, 100vw" priority />
      </Section>

      <Section surface="light" aria-labelledby="h-portfolio">
        <SectionHeading
          id="h-portfolio"
          eyebrow={t(PROJETOS.portfolioEyebrow, idioma)}
          title={t(PROJETOS.portfolioTitulo, idioma)}
          lead={t(PROJETOS.portfolioLead, idioma)}
        />
        <div className="mt-12">
          <Portfolio />
        </div>
      </Section>

      <Section surface="deep" aria-labelledby="h-como">
        <SectionHeading id="h-como" eyebrow={t(PROJETOS.comoEyebrow, idioma)} title={t(PROJETOS.comoTitulo, idioma)} max="wide" />
        <ol className="mt-12 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-4">
          {PROJETOS.passos.map((p) => (
            <li key={p.n} className="border-t border-[color:var(--hairline)] pt-5">
              <span className="numeral text-[length:var(--text-h3)] text-[color:var(--muted)]">{p.n}</span>
              <h3 className="mt-3 font-display text-[length:var(--text-h3)] font-semibold">{t(p.titulo, idioma)}</h3>
              <p className="mt-2 text-sm text-[color:var(--muted)]">{t(p.texto, idioma)}</p>
            </li>
          ))}
        </ol>
        <p className="mt-12 max-w-[70ch] text-sm text-[color:var(--muted)]">{t(PROJETOS.nota, idioma)}</p>
      </Section>

      <Section surface="deep" contour>
        <FinalCta idioma={idioma} title={t(PROJETOS.ctaTitulo, idioma)} body={t(PROJETOS.ctaCorpo, idioma)} />
      </Section>
    </>
  );
}
