import Link from 'next/link';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Button } from '@/components/ui/Button';
import { SocialLinks } from '@/components/ui/SocialLinks';
import { CONTACTOS, MERCADOS_EN } from '@/content/i18n/contactos';
import { COUNTRIES, COUNTRY_CODES } from '@/content/registry';
import { SITE } from '@/content/site';
import type { Idioma } from '@/content/types';
import { ligacao } from '@/lib/i18n/rotas';
import { t } from '@/lib/i18n/texto';

/** A página de contactos, nos dois idiomas. */
export function Contactos({ idioma, trilho }: { idioma: Idioma; trilho: React.ReactNode }) {
  const diagnostico = ligacao('/diagnostico', idioma).href;

  return (
    <>
      <Section surface="deep" contour>
        {trilho}
        <SectionHeading as="h1" eyebrow={t(CONTACTOS.etiqueta, idioma)} title={t(CONTACTOS.titulo, idioma)} lead={t(CONTACTOS.lead, idioma)} />
        <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button asChild size="lg">
            <Link href={diagnostico}>{t(CONTACTOS.cta, idioma)}</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={`https://wa.me/${SITE.whatsapp.e164}`} target="_blank" rel="noopener noreferrer">
              WhatsApp {SITE.whatsapp.display}
            </a>
          </Button>
        </div>

        <div className="mt-14 grid lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 className="rule-label text-[color:var(--muted)]">{t(CONTACTOS.canais, idioma)}</h2>
            <SocialLinks variant="list" className="mt-4" idioma={idioma} />
          </div>
        </div>
      </Section>

      <Section surface="light" aria-labelledby="h-mercados-contacto">
        <SectionHeading id="h-mercados-contacto" eyebrow={t(CONTACTOS.mercadosEtiqueta, idioma)} title={t(CONTACTOS.mercadosTitulo, idioma)} />
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {COUNTRY_CODES.map((code) => {
            const c = COUNTRIES[code];
            const en = MERCADOS_EN[code];
            const nome = idioma === 'en' ? en.name : c.name;
            const regime =
              c.privacyRegime === 'MZ' ? t(CONTACTOS.protecaoDados, idioma) : idioma === 'en' ? (en.privacyRegime ?? c.privacyRegime) : c.privacyRegime;
            return (
              <div key={code} className="border border-[color:var(--border)] p-6">
                <h2 className="font-display text-[length:var(--text-h3)]">{nome}</h2>
                <p className="mt-1.5 font-techno font-medium text-[length:var(--text-micro)] text-[color:var(--muted)]">
                  {c.dialCode} · {c.currency} · {regime}
                </p>
                <p className="mt-4 text-sm text-[color:var(--muted)]">{idioma === 'en' ? en.positioning : c.positioning}</p>
                {/* Linha local quando existir; caso contrário o número da empresa,
                    identificado como tal para não sugerir presença local. */}
                <div className="mt-5 flex flex-col gap-2">
                  <a
                    href={`https://wa.me/${(c.whatsapp ?? SITE.whatsapp).e164}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center text-sm text-[color:var(--accent)] underline-offset-4 hover:underline"
                  >
                    WhatsApp {(c.whatsapp ?? SITE.whatsapp).display}
                    {!c.whatsapp && <span className="ml-1.5 text-[color:var(--muted)]">{t(CONTACTOS.linhaAgoramoz, idioma)}</span>}
                  </a>
                  <Link
                    href={`${diagnostico}?pais=${code}`}
                    className="inline-flex min-h-11 items-center text-sm text-[color:var(--accent)] underline-offset-4 hover:underline"
                  >
                    {t(CONTACTOS.solicitar, idioma).replace('{pais}', nome)}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </Section>
    </>
  );
}
