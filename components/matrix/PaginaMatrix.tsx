import Link from 'next/link';
import { ArrowDown, ArrowRight } from 'lucide-react';
import type { Idioma } from '@/content/types';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  COPIA_MATRIX as C,
  FASES,
  MODULOS,
  MOTOR,
  PLANOS,
  REGRAS,
  TEXTO_FASES,
  TEXTO_FECHO,
  TEXTO_MODULOS,
  TEXTO_PLANOS,
  TEXTO_REGRAS,
  TEXTO_SEMANA,
  TEXTO_VISAO,
  VISAO,
  tx,
} from '@/content/matrix';
import { ligacao } from '@/lib/i18n/rotas';
import { Autoavaliacao } from './Autoavaliacao';
import { Semana } from './Semana';

/**
 * MATRIX-01 — Página pública do Made In Mindset, a mesma nos dois idiomas.
 * Estática: só a autoavaliação e o dia da semana correm no navegador.
 */
/** `trilho` vem da página: cada `page.tsx` rende o seu (guardado em lib/seo/rotas.test.ts). */
export function PaginaMatrix({ idioma, trilho }: { idioma: Idioma; trilho: React.ReactNode }) {
  const p = (texto: { pt: string; en: string }) => tx(texto, idioma);
  const contactos = ligacao('/contactos', idioma).href;

  return (
    <div lang={idioma === 'pt' ? 'pt-PT' : 'en'}>
      <Section surface="deep" contour>
        {trilho}
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <Badge variant="conceptual">{p(C.estado)}</Badge>
        </div>
        <SectionHeading as="h1" eyebrow={p(C.eyebrow)} title={p(C.titulo)} lead={p(C.missao)} max="wide" />
        <p className="font-display mt-10 text-[length:var(--text-h3)] italic tracking-[-0.02em]">{p(C.slogan)}</p>
        <p className="mt-6 max-w-[62ch] text-sm text-[color:var(--muted)]">{p(C.publico)}</p>
        <div className="mt-10 flex flex-wrap gap-4">
          <Button asChild variant="signal" size="lg">
            <a href="#autoavaliacao">
              {p(C.ctaAvaliar)}
              <ArrowDown className="size-4" aria-hidden />
            </a>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/matrix/criar-conta">{p(C.ctaConta)}</Link>
          </Button>
          <Button asChild variant="link" size="lg">
            <Link href="/matrix/entrar">{p(C.ctaEntrar)}</Link>
          </Button>
        </div>
        <blockquote className="rule mt-14 max-w-[62ch] pt-8">
          <p className="rule-label text-[color:var(--accent)]">{p(C.principioRotulo)}</p>
          <p className="mt-3 text-[length:var(--text-lead)]">{p(C.principio)}</p>
        </blockquote>
      </Section>

      <Section surface="light" id="autoavaliacao" aria-labelledby="h-avaliacao">
        <SectionHeading
          id="h-avaliacao"
          number={p(C.avaliacaoNumero)}
          eyebrow="Life Discovery Engine"
          title={p(C.avaliacaoTitulo)}
          lead={p(C.avaliacaoLead)}
        />
        <p className="mt-8 max-w-[70ch] border-l-2 border-[color:var(--color-energy-500)] pl-4 text-sm text-[color:var(--muted)]">
          {p(C.avaliacaoAviso)}
        </p>
        <div className="mt-12">
          <Autoavaliacao idioma={idioma} />
        </div>
      </Section>

      <Section surface="tint" aria-labelledby="h-visao">
        <SectionHeading id="h-visao" number={p(TEXTO_VISAO.numero)} eyebrow="Vision" title={p(TEXTO_VISAO.titulo)} lead={p(TEXTO_VISAO.lead)} />
        <div className="mt-14 grid gap-12 lg:grid-cols-2">
          <ol className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {VISAO.map((v, i) => (
              <li key={i} className="flex gap-3 border-t border-dashed border-[color:var(--hairline)] pt-3 text-sm">
                <span className="numeral text-[color:var(--muted)]">{String(i + 1).padStart(2, '0')}</span>
                <span>{p(v)}</span>
              </li>
            ))}
          </ol>
          <div>
            <p className="rule-label text-[color:var(--muted)]">{p(TEXTO_VISAO.exemploRotulo)}</p>
            <p className="font-display mt-3 text-[length:var(--text-h3)] tracking-[-0.02em]">{p(TEXTO_VISAO.exemplo)}</p>
            <p className="rule-label mt-8 text-[color:var(--muted)]">{p(TEXTO_VISAO.motorTitulo)}</p>
            <ol className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {MOTOR.map((m, i) => (
                <li key={i} className="flex gap-2">
                  <span className="numeral w-6 shrink-0 text-[color:var(--muted)]">{i + 1}</span>
                  {p(m)}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Section>

      <Section surface="light" aria-labelledby="h-modulos">
        <SectionHeading id="h-modulos" number={p(TEXTO_MODULOS.numero)} eyebrow="Modules" title={p(TEXTO_MODULOS.titulo)} lead={p(TEXTO_MODULOS.lead)} />
        <ul className="mt-14 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] md:grid-cols-2 lg:grid-cols-3">
          {MODULOS.map((m) => (
            <li key={m.nome} className="flex flex-col gap-3 bg-[color:var(--surface)] p-6">
              <p className="rule-label flex items-center justify-between gap-2 text-[color:var(--muted)]">
                <span>{p(m.area)}</span>
                <span>
                  {p(TEXTO_MODULOS.fase)} {m.fase}
                </span>
              </p>
              <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">{m.nome}</h3>
              <p className="text-sm text-[color:var(--muted)]">{p(m.descricao)}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section surface="tint" aria-labelledby="h-semana">
        <SectionHeading id="h-semana" number={p(TEXTO_SEMANA.numero)} eyebrow="Discipline & Motivation" title={p(TEXTO_SEMANA.titulo)} lead={p(TEXTO_SEMANA.lead)} />
        <div className="mt-14">
          <Semana idioma={idioma} />
        </div>
      </Section>

      <Section surface="light" id="fases" aria-labelledby="h-fases">
        <SectionHeading id="h-fases" number={p(TEXTO_FASES.numero)} eyebrow="Roadmap" title={p(TEXTO_FASES.titulo)} lead={p(TEXTO_FASES.lead)} max="wide" />
        <ol className="mt-14 space-y-0">
          {FASES.map((f, i) => (
            <li key={i} className="grid gap-4 border-t border-[color:var(--border)] py-6 md:grid-cols-12">
              <div className="md:col-span-3">
                <p className="numeral text-[length:var(--text-h3)]">{`F${i}`}</p>
                {i === 0 && (
                  <Badge variant="conceptual" className="mt-2">
                    {p(TEXTO_FASES.agora)}
                  </Badge>
                )}
              </div>
              <div className="md:col-span-5">
                <h3 className="font-display text-lg font-semibold tracking-[-0.01em]">{p(f.nome)}</h3>
                <p className="mt-2 text-sm text-[color:var(--muted)]">{p(f.entrega)}</p>
              </div>
              <p className="text-sm md:col-span-4">
                <span className="rule-label block text-[color:var(--muted)]">{p(TEXTO_FASES.criterio)}</span>
                <span className="mt-1 block">{p(f.criterio)}</span>
              </p>
            </li>
          ))}
        </ol>
      </Section>

      <Section surface="dark" aria-labelledby="h-regras">
        <SectionHeading id="h-regras" number={p(TEXTO_REGRAS.numero)} eyebrow="Guardrails" title={p(TEXTO_REGRAS.titulo)} />
        <ul className="mt-14 grid gap-x-10 gap-y-5 md:grid-cols-2">
          {REGRAS.map((r, i) => (
            <li key={i} className="flex gap-3 border-t border-dashed border-[color:var(--hairline)] pt-4">
              <span aria-hidden className="text-[color:var(--color-signal-500)]">✕</span>
              <span>{p(r)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section surface="light" aria-labelledby="h-planos">
        <SectionHeading id="h-planos" number={p(TEXTO_PLANOS.numero)} eyebrow="Plans" title={p(TEXTO_PLANOS.titulo)} lead={p(TEXTO_PLANOS.lead)} />
        <ul className="mt-14 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] sm:grid-cols-2 lg:grid-cols-4">
          {PLANOS.map((pl) => (
            <li key={pl.nome} className="bg-[color:var(--surface)] p-6">
              <h3 className="font-display text-2xl font-semibold tracking-[-0.02em]">{pl.nome}</h3>
              <p className="mt-2 text-sm text-[color:var(--muted)]">{p(pl.posicao)}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section surface="deep" contour>
        <p className="font-display max-w-[22ch] text-[length:var(--text-statement)] leading-[var(--leading-heading)] tracking-[var(--tracking-heading)]">
          {p(TEXTO_FECHO.frase)}
        </p>
        <p className="mt-6 max-w-[50ch] text-[length:var(--text-lead)] text-[color:var(--muted)]">{p(TEXTO_FECHO.lead)}</p>
        <div className="mt-10">
          <Button asChild variant="signal" size="lg">
            <Link href={contactos}>
              {p(TEXTO_FECHO.contactar)}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </Section>
    </div>
  );
}
