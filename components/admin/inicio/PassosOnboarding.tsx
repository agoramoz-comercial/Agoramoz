'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export interface Passo {
  readonly id: string;
  readonly titulo: string;
  readonly texto: string;
  readonly href: string;
  readonly accao: string;
}

const LIMA = '#DDF247';

/**
 * ONB-01 — Os passos do onboarding, com o progresso guardado neste browser
 * (é uma conveniência: se se perder, recomeça-se do zero, sem dano).
 */
export function PassosOnboarding({ chave, passos }: { chave: string; passos: readonly Passo[] }) {
  const [feitos, setFeitos] = useState<readonly string[]>([]);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(chave) ?? '[]');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lido do browser só depois de montar
      if (Array.isArray(v)) setFeitos(v.filter((x): x is string => typeof x === 'string'));
    } catch {
      /* sem armazenamento: começa do zero */
    }
  }, [chave]);
  const alternar = (id: string) => {
    const novo = feitos.includes(id) ? feitos.filter((x) => x !== id) : [...feitos, id];
    setFeitos(novo);
    try {
      localStorage.setItem(chave, JSON.stringify(novo));
    } catch {
      /* ignorado */
    }
  };
  const n = passos.filter((p) => feitos.includes(p.id)).length;
  const pct = Math.round((n / passos.length) * 100);

  return (
    <div className="rounded-[30px] bg-[#0b0a09] p-5 text-white sm:p-6">
      <div className="flex items-center gap-4">
        <div
          className="grid size-16 shrink-0 place-items-center rounded-full"
          style={{ background: `conic-gradient(${LIMA} ${pct * 3.6}deg, #2a2a28 0deg)` }}
          role="img"
          aria-label={`${n} de ${passos.length} passos feitos`}
        >
          <span className="grid size-12 place-items-center rounded-full bg-[#0b0a09] text-sm tabular-nums">{pct}%</span>
        </div>
        <div>
          <p className="text-xl tracking-[-0.02em]">Primeiros passos</p>
          <p className="text-xs text-white/60">
            {n} de {passos.length} feitos · marque cada um quando o tiver experimentado
          </p>
        </div>
      </div>
      <ol className="mt-5 space-y-2">
        {passos.map((p, i) => {
          const feito = feitos.includes(p.id);
          return (
            <li key={p.id} className={cn('flex items-start gap-3 rounded-[20px] p-3', feito ? 'bg-white/5' : 'bg-[#1a1a19]')}>
              <button
                type="button"
                onClick={() => alternar(p.id)}
                aria-pressed={feito}
                aria-label={feito ? `Desmarcar: ${p.titulo}` : `Marcar como feito: ${p.titulo}`}
                className={cn(
                  'mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border text-xs',
                  feito ? 'border-transparent text-[#0b0a09]' : 'border-white/25',
                )}
                style={feito ? { background: LIMA } : undefined}
              >
                {feito ? <Check className="size-4" /> : i + 1}
              </button>
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm', feito && 'text-white/50 line-through')}>{p.titulo}</p>
                <p className="mt-0.5 text-xs text-white/55">{p.texto}</p>
              </div>
              <Link href={p.href} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-xs text-[#0b0a09]">
                {p.accao} <ArrowUpRight className="size-3.5" />
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
