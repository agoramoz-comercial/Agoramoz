import Link from 'next/link';
import { ofertaActiva, precoUsd } from '@/content/loja/catalogo';
import { Suspense } from 'react';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SplitHeading } from '@/components/motion/SplitHeading';
import { Accordion } from '@/components/ui/Accordion';
import { DiagnosticForm } from '@/components/form/DiagnosticForm';
import { FaqJsonLd } from '@/components/seo/JsonLd';
import { DIAGNOSTICO } from '@/content/i18n/diagnostico';
import type { Idioma } from '@/content/types';
import { produtoEmVigor } from '@/lib/loja/produtos';
import { caminhoNoIdioma, t } from '@/lib/i18n/texto';
import { PAGOS_LIGADOS } from '@/lib/loja/rotas';

/**
 * O corpo da página de diagnóstico, nos dois idiomas. A marcação é a que
 * estava em `app/(site)/diagnostico/page.tsx`, sem mudar uma classe: o design
 * português fica igual e o inglês é o mesmo design.
 *
 * O trilho vem da rota — cada `page.tsx` declara o seu `<Breadcrumbs>`, que é o
 * contrato de `lib/seo/rotas.test.ts`.
 *
 * A FAQ passa a ter o caminho da página. Sem ele, o `@id` saía `…/#faq`, o
 * mesmo da FAQ da página inicial — o defeito já corrigido nas soluções.
 */
export async function Diagnostico({ idioma, trilho }: { idioma: Idioma; trilho: React.ReactNode }) {
  const faq = DIAGNOSTICO.faq.map((f) => ({ q: t(f.q, idioma), a: t(f.a, idioma) }));
  // Retirado da loja, a página deixa de o anunciar e aponta para os que ficam.
  const express = await produtoEmVigor('diagnostico-express');
  const normal = express && ofertaActiva(express) && express.precoNormalCents ? precoUsd(express.precoNormalCents) : null;
  const preco = express ? precoUsd(express.precoCents) : null;

  return (
    <>
      <FaqJsonLd items={faq} path={caminhoNoIdioma('/diagnostico', idioma)} />

      <Section surface="deep" contour>
        {trilho}
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <div className="rule flex items-baseline gap-4 pt-6">
              <span className="rule-label text-[color:var(--muted)]">{t(DIAGNOSTICO.eyebrow, idioma)}</span>
              <span className="rule-label text-[color:var(--accent)]">{t(DIAGNOSTICO.nome, idioma)}</span>
            </div>
            <SplitHeading
              as="h1"
              className="mt-10 max-w-[15ch] text-[length:var(--text-h1)] leading-[var(--leading-display)] font-bold tracking-[var(--tracking-display)]"
            >
              {t(DIAGNOSTICO.titulo, idioma)}
            </SplitHeading>
            <p className="mt-8 max-w-[48ch] text-[length:var(--text-lead)] text-[color:var(--muted)]">{t(DIAGNOSTICO.promessa, idioma)}</p>
            <ol className="mt-12">
              {DIAGNOSTICO.entregas.map((d, i) => (
                <li key={d.pt} className="flex items-baseline gap-6 border-t border-dashed border-[color:var(--hairline)] py-4">
                  <span className="rule-label shrink-0 text-[color:var(--accent)]">{String(i + 1).padStart(2, '0')}</span>
                  <span className="text-sm text-[color:var(--muted)]">{t(d, idioma)}</span>
                </li>
              ))}
            </ol>
            <p className="rule mt-10 pt-5 text-sm text-[color:var(--muted)]">{t(DIAGNOSTICO.garantia, idioma)}</p>
          </div>

          <Suspense fallback={<div className="min-h-[32rem]  border border-[color:var(--border)]" />}>
            <DiagnosticForm idioma={idioma} />
          </Suspense>
        </div>
      </Section>

      {PAGOS_LIGADOS ? (
      <Section surface="light" aria-labelledby="h-diag-pagos">
        <div className="grid gap-8 border border-[color:var(--border)] p-6 sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div>
            <p className="rule-label text-[color:var(--accent)]">{idioma === 'en' ? 'Next step' : 'Passo seguinte'}</p>
            <h2 id="h-diag-pagos" className="mt-4 max-w-[24ch] text-[length:var(--text-h2)] font-bold leading-tight tracking-tight">
              {idioma === 'en'
                ? `Talk it through with our team${preco ? ` for ${preco}` : ''}.`
                : `Fale sobre as suas respostas com a nossa equipa${preco ? ` por ${preco}` : ''}.`}
            </h2>
            <p className="mt-5 max-w-[56ch] text-[color:var(--muted)]">
              {!express
                ? idioma === 'en'
                  ? 'See the paid diagnoses done by our team. Pay by card or PayPal.'
                  : 'Veja os diagnósticos pagos, feitos pela nossa equipa. Pague com cartão ou PayPal.'
                : idioma === 'en'
                  ? `${express.nome}: a 30-minute video call to read your answers and set the 3 priorities.${normal ? ` Normal price ${normal}; launch offer ${preco}.` : ''} Pay by card or PayPal.`
                  : `${express.nome}: 30 minutos em videochamada para ler as suas respostas e definir as 3 prioridades.${normal ? ` Preço normal ${normal}; oferta de lançamento ${preco}.` : ''} Pague com cartão ou PayPal.`}
            </p>
          </div>
          <div className="grid gap-3">
            <Link
              href={caminhoNoIdioma('/diagnostico/pagos', idioma)}
              className="inline-flex min-h-12 items-center justify-center bg-[#FFD21F] px-6 font-semibold text-[#0b0b0c] hover:bg-[#ffdb4d]"
            >
              {idioma === 'en' ? 'See the paid diagnoses' : 'Ver os diagnósticos pagos'}
            </Link>
          </div>
        </div>
      </Section>
      ) : null}

      <Section surface="light" aria-labelledby="h-faq-diag">
        <SectionHeading id="h-faq-diag" eyebrow={t(DIAGNOSTICO.faqEyebrow, idioma)} title={t(DIAGNOSTICO.faqTitulo, idioma)} />
        <div className="mt-10 max-w-[52rem]">
          <Accordion items={faq} />
        </div>
      </Section>
    </>
  );
}
