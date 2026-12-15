import Link from 'next/link';
import { Section } from '@/components/ui/Section';
import { Carrossel } from '@/components/casos/Carrossel';
import type { Idioma } from '@/content/types';
import { lerCasos } from '@/lib/casos/dados';
import { paraOSite } from '@/lib/casos/regras';
import { ligacao } from '@/lib/i18n/rotas';

export const CASOS_TEXTO = {
  pt: {
    trilho: 'Casos',
    inicio: 'Início',
    etiqueta: 'Casos',
    titulo: 'Sectores onde trabalhamos e empresas que confiam em nós.',
    lead: 'Cada sector mostra as empresas com quem trabalhámos. Os logótipos aparecem com autorização de cada cliente.',
    vazio: 'Em preparação: os casos deste sector serão publicados em breve.',
    cta: 'Conversar sobre o seu sector',
    meta: 'Casos por sector: clientes da AGORAMOZ',
    metaDesc: 'Os sectores de actuação da AGORAMOZ e as empresas com quem trabalhamos em cada um.',
  },
  en: {
    trilho: 'Cases',
    inicio: 'Home',
    etiqueta: 'Cases',
    titulo: 'The sectors we work in and the companies that trust us.',
    lead: 'Each sector shows the companies we have worked with. Logos appear with each client’s permission.',
    vazio: 'In preparation: the cases for this sector will be published soon.',
    cta: 'Talk about your sector',
    meta: 'Cases by sector: AGORAMOZ clients',
    metaDesc: 'AGORAMOZ’s sectors of activity and the companies we work with in each.',
  },
} as const;

/** A página «Casos» nos dois idiomas: um bloco por sector, com o carrossel de logótipos. */
export async function Casos({ idioma, trilho }: { idioma: Idioma; trilho: React.ReactNode }) {
  const x = CASOS_TEXTO[idioma];
  const sectores = paraOSite(await lerCasos());
  return (
    <>
      <Section surface="deep" contour>
        {trilho}
        <div className="rule flex items-baseline gap-4 pt-6">
          <span className="rule-label text-[color:var(--accent)]">{x.etiqueta}</span>
        </div>
        <h1 className="mt-10 max-w-[22ch] text-[length:var(--text-display)] leading-[var(--leading-display)] font-bold tracking-[var(--tracking-display)]">
          {x.titulo}
        </h1>
        <p className="mt-10 max-w-[56ch] text-[length:var(--text-lead)] text-[color:var(--muted)]">{x.lead}</p>
      </Section>

      <Section surface="light" aria-label={x.etiqueta}>
        <ol className="grid gap-16">
          {sectores.map((s, i) => {
            const nome = idioma === 'en' && s.nome_en ? s.nome_en : s.nome_pt;
            const desc = idioma === 'en' ? s.descricao_en || s.descricao_pt : s.descricao_pt;
            const logos = s.clientes.map((c) => ({ id: c.id, nome: c.nome, logo: c.logo!, url: c.url }));
            return (
              <li key={s.id} id={s.id} className="scroll-mt-28 border-t border-dashed border-[color:var(--hairline)] pt-8">
                <div className="flex flex-wrap items-baseline gap-4">
                  <span className="numeral text-[length:var(--text-h3)] text-[color:var(--muted)]">{String(i + 1).padStart(2, '0')}</span>
                  <h2 className="font-display text-[length:var(--text-h3)] font-semibold">{nome}</h2>
                  {logos.length > 0 && <span className="text-sm text-[color:var(--muted)]">{logos.length}</span>}
                </div>
                {desc && <p className="mt-3 max-w-[64ch] text-[color:var(--muted)]">{desc}</p>}
                <div className="mt-8">{logos.length > 0 ? <Carrossel logos={logos} /> : <p className="text-sm text-[color:var(--muted)]">{x.vazio}</p>}</div>
              </li>
            );
          })}
          {sectores.length === 0 && <li className="text-[color:var(--muted)]">{x.vazio}</li>}
        </ol>
        <div className="mt-16">
          <Link
            href={ligacao('/marcar', idioma).href}
            className="inline-flex min-h-12 items-center rounded-full bg-[#FFD21F] px-6 font-semibold text-[#0b0b0c]"
          >
            {x.cta}
          </Link>
        </div>
      </Section>
    </>
  );
}
