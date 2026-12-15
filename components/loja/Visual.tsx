import type { Produto } from '@/content/loja/catalogo';

/**
 * Visual abstracto de cada produto (não temos fotografias de produto: as
 * skills são software). Esfera de anéis com a cor do produto, sobre o cinzento
 * claro dos cartões da referência.
 */
const COR: Record<Produto['cor'], [string, string]> = {
  azul: ['#1d3fb8', '#7fa5be'],
  verde: ['#00a85a', '#bfe9d2'],
  amarelo: ['#e0b400', '#fff1a8'],
  tinta: ['#0b0b0c', '#5e8aa3'],
};

export function Visual({ p, grande = false }: { p: Produto; grande?: boolean }) {
  const [a, b] = COR[p.cor];
  const id = `g-${p.id}${grande ? '-g' : ''}`;
  return (
    <svg viewBox="0 0 200 160" role="img" aria-label={p.nome} className="h-full w-full">
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor={b} />
          <stop offset="100%" stopColor={a} />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="138" rx="54" ry="7" fill="#000" opacity=".12" />
      <circle cx="100" cy="78" r="46" fill={`url(#${id})`} />
      {Array.from({ length: 9 }, (_, i) => (
        <ellipse
          key={i}
          cx="100"
          cy="78"
          rx="46"
          ry={46 * Math.abs(Math.cos((i * Math.PI) / 9))}
          fill="none"
          stroke="#fff"
          strokeOpacity=".28"
          strokeWidth=".6"
        />
      ))}
      <ellipse cx="100" cy="78" rx="72" ry="16" fill="none" stroke={a} strokeOpacity=".55" strokeWidth="1" transform="rotate(-12 100 78)" />
      <text x="100" y="83" textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff" letterSpacing="1.2">
        {p.nome.split(' ')[0]}
      </text>
    </svg>
  );
}
