'use client';

import { LogoCarousel } from '@/components/ui/logo-carousel';
import { LOGOS_TECNOLOGIAS } from '@/components/v3/logos-tecnologias';
import type { Lingua } from '@/content/types';

const T: Record<Lingua, { titulo: string; lead: string; nota: string; lista: string }> = {
  pt: {
    titulo: 'Tecnologias que usamos',
    lead: 'Construímos com as ferramentas que as melhores equipas do mundo usam.',
    nota: 'As marcas pertencem aos respectivos titulares; não implica parceria.',
    lista: 'Lista das tecnologias',
  },
  en: {
    titulo: 'Technologies we use',
    lead: 'We build with the tools the best teams in the world rely on.',
    nota: 'Trademarks belong to their respective owners; no partnership is implied.',
    lista: 'List of technologies',
  },
  fr: {
    titulo: 'Technologies que nous utilisons',
    lead: 'Nous construisons avec les outils des meilleures équipes du monde.',
    nota: 'Les marques appartiennent à leurs titulaires ; aucun partenariat n’est sous-entendu.',
    lista: 'Liste des technologies',
  },
  es: {
    titulo: 'Tecnologías que usamos',
    lead: 'Construimos con las herramientas que usan los mejores equipos del mundo.',
    nota: 'Las marcas pertenecen a sus titulares; no implica asociación.',
    lista: 'Lista de tecnologías',
  },
  de: {
    titulo: 'Technologien, die wir nutzen',
    lead: 'Wir bauen mit den Werkzeugen der besten Teams der Welt.',
    nota: 'Die Marken gehören ihren Inhabern; eine Partnerschaft ist nicht impliziert.',
    lista: 'Liste der Technologien',
  },
  ar: {
    titulo: 'التقنيات التي نستخدمها',
    lead: 'نبني بالأدوات التي تعتمد عليها أفضل الفرق في العالم.',
    nota: 'العلامات التجارية مملوكة لأصحابها؛ ولا يعني ذلك وجود شراكة.',
    lista: 'قائمة التقنيات',
  },
};

export function TecnologiasV3({ lingua }: { lingua: Lingua }) {
  const x = T[lingua];
  return (
    <section aria-labelledby="v3-tecnologias-t" className="px-4 py-20 sm:px-6 lg:py-28">
      <div className="mx-auto flex max-w-[110rem] flex-col items-center gap-8 text-center">
        <div>
          <h2 id="v3-tecnologias-t" className="v3-titulo">{x.titulo}</h2>
          <p className="mx-auto mt-4 max-w-[52ch] text-lg text-[var(--v3-cinza)]">{x.lead}</p>
        </div>
        <div dir="ltr" aria-hidden className="v3-vidro px-6 py-4">
          <div className="sm:hidden"><LogoCarousel columnCount={2} logos={LOGOS_TECNOLOGIAS} /></div>
          <div className="hidden sm:block"><LogoCarousel columnCount={3} logos={LOGOS_TECNOLOGIAS} /></div>
        </div>
        <ul aria-label={x.lista} className="sr-only">
          {LOGOS_TECNOLOGIAS.map((l) => <li key={l.id}>{l.name}</li>)}
        </ul>
        <p className="text-xs text-[var(--v3-cinza)]">{x.nota}</p>
      </div>
    </section>
  );
}
