import { FaqJsonLd } from '@/components/seo/JsonLd';
import { FinalCta } from '@/components/sections/FinalCta';
import { Accordion } from '@/components/ui/Accordion';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { FAQ } from '@/content/i18n/faq';
import type { Idioma } from '@/content/types';
import { caminhoNoIdioma, t } from '@/lib/i18n/texto';

/** Website Final 2026, §22: objeções reais, incluindo o que não fazemos. Nos dois idiomas. */
export function Faq({ idioma, trilho }: { idioma: Idioma; trilho: React.ReactNode }) {
  const items = FAQ.items.map((f) => ({ q: t(f.q, idioma), a: t(f.a, idioma) }));
  const eyebrow = t(FAQ.eyebrow, idioma);
  return (
    <>
      <FaqJsonLd items={items} path={caminhoNoIdioma('/faq', idioma)} />
      <Section surface="deep" contour>
        {trilho}
        <SectionHeading as="h1" eyebrow={eyebrow} title={t(FAQ.titulo, idioma)} lead={t(FAQ.lead, idioma)} max="wide" />
      </Section>

      <Section surface="light" aria-labelledby="h-faq">
        <h2 id="h-faq" className="sr-only">
          {eyebrow}
        </h2>
        <div className="max-w-[52rem]">
          <Accordion items={items} />
        </div>
      </Section>

      <Section surface="deep" contour>
        <FinalCta idioma={idioma} />
      </Section>
    </>
  );
}
