import Image from 'next/image';

export interface LogoCarrossel {
  id: string;
  nome: string;
  logo: string;
  url: string | null;
}

/**
 * Carrossel automático e contínuo (só CSS): a faixa tem os logótipos duas
 * vezes e desliza metade da largura, por isso volta ao início sem salto.
 * Pára ao passar o rato ou com foco; sem animação para quem a desliga.
 * Com poucos logótipos repete-os até encher a faixa.
 */
export function Carrossel({ logos, escuro = false }: { logos: LogoCarrossel[]; escuro?: boolean }) {
  if (logos.length === 0) return null;
  const vezes = Math.max(1, Math.ceil(8 / logos.length));
  const serie = Array.from({ length: vezes }, () => logos).flat();
  const duracao = `${Math.max(20, serie.length * 4)}s`;
  const item = (l: LogoCarrossel, i: number, copia: boolean) => {
    const img = (
      <Image
        src={l.logo}
        alt={copia ? '' : l.nome}
        width={160}
        height={64}
        sizes="160px"
        className={`h-12 w-auto max-w-[160px] object-contain opacity-80 transition hover:opacity-100 ${escuro ? 'brightness-0 invert' : 'grayscale hover:grayscale-0'}`}
      />
    );
    return (
      <li key={`${copia ? 'b' : 'a'}-${i}-${l.id}`} className="flex h-20 shrink-0 items-center px-8" aria-hidden={copia || undefined}>
        {l.url && !copia ? (
          <a href={l.url} target="_blank" rel="noopener noreferrer" title={l.nome}>
            {img}
          </a>
        ) : (
          img
        )}
      </li>
    );
  };
  return (
    <div
      className="casos-carrossel relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
      style={{ ['--casos-duracao' as string]: duracao }}
    >
      <ul className="casos-faixa flex w-max">
        {serie.map((l, i) => item(l, i, i >= logos.length))}
        {serie.map((l, i) => item(l, i, true))}
      </ul>
    </div>
  );
}
