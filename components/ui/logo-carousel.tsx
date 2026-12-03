'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

/**
 * Colunas de logótipos que trocam com animação (adaptado do LogoCarousel do
 * 21st.dev). Ajustes: baralha só depois de montar (sem diferença
 * servidor/cliente), pára fora do ecrã, respeita `prefers-reduced-motion` e
 * dá a cada logótipo um nome acessível.
 */
export interface Logo {
  name: string;
  id: number;
  img: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}

const CICLO = 2000;
const PASSO = 100;

function baralhar<T>(a: T[]): T[] {
  const s = [...a];
  for (let i = s.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [s[i], s[j]] = [s[j]!, s[i]!];
  }
  return s;
}

function distribuir(logos: Logo[], n: number, mistura: boolean): Logo[][] {
  const base = mistura ? baralhar(logos) : logos;
  const cols: Logo[][] = Array.from({ length: n }, () => []);
  base.forEach((l, i) => cols[i % n]!.push(l));
  const max = Math.max(...cols.map((c) => c.length));
  cols.forEach((c, k) => {
    let i = k;
    while (c.length < max) c.push(base[i++ % base.length]!);
  });
  return cols;
}

const LogoColumn = React.memo(function LogoColumn({
  logos,
  index,
  currentTime,
  reduzido,
}: {
  logos: Logo[];
  index: number;
  currentTime: number;
  reduzido: boolean;
}) {
  const t = (currentTime + index * 200) % (CICLO * logos.length);
  const atual = logos[Math.floor(t / CICLO)]!;
  const Img = atual.img;
  return (
    <div className="relative h-16 w-28 overflow-hidden md:h-24 md:w-48">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${atual.id}-${index}`}
          role="img"
          aria-label={atual.name}
          className="absolute inset-0 flex items-center justify-center text-[var(--v3-papel)]"
          initial={reduzido ? { opacity: 0 } : { y: '10%', opacity: 0, filter: 'blur(8px)' }}
          animate={
            reduzido
              ? { opacity: 1 }
              : { y: '0%', opacity: 1, filter: 'blur(0px)', transition: { type: 'spring', stiffness: 300, damping: 20 } }
          }
          exit={reduzido ? { opacity: 0 } : { y: '-20%', opacity: 0, filter: 'blur(6px)', transition: { duration: 0.3 } }}
        >
          <Img aria-hidden focusable="false" className="h-8 max-h-[70%] w-auto max-w-[85%] md:h-12" />
        </motion.div>
      </AnimatePresence>
    </div>
  );
});

export function LogoCarousel({ columnCount = 2, logos }: { columnCount?: number; logos: Logo[] }) {
  const reduzido = useReducedMotion() ?? false;
  const raiz = useRef<HTMLDivElement>(null);
  const [visivel, setVisivel] = useState(false);
  const [tempo, setTempo] = useState(0);
  const [colunas, setColunas] = useState<Logo[][]>(() => distribuir(logos, columnCount, false));

  useEffect(() => {
    queueMicrotask(() => setColunas(distribuir(logos, columnCount, true)));
  }, [logos, columnCount]);

  useEffect(() => {
    const el = raiz.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      queueMicrotask(() => setVisivel(true));
      return;
    }
    const io = new IntersectionObserver((e) => setVisivel(e.some((x) => x.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visivel) return;
    const id = setInterval(() => setTempo((t) => t + PASSO), PASSO);
    return () => clearInterval(id);
  }, [visivel]);

  return (
    <div ref={raiz} className="flex justify-center gap-4">
      {colunas.map((c, i) => (
        <LogoColumn key={i} logos={c} index={i} currentTime={tempo} reduzido={reduzido} />
      ))}
    </div>
  );
}

export { LogoColumn };
