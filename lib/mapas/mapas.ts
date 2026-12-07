import { geoCentroid, geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import mundo110 from 'world-atlas/countries-110m.json';
import mundo50 from 'world-atlas/countries-50m.json';
import { NOME_PT, NUMERICO } from './iso';

/**
 * MAPA-01 — Mapas coropléticos desenhados no servidor (Natural Earth, domínio
 * público, pacote `world-atlas`). Só geometria: os números vêm sempre de quem
 * chama (contagens reais da base). Sem mosaicos nem serviços de terceiros.
 */

type Pais = Feature<Polygon | MultiPolygon, { name: string }>;
const paisesDe = (topo: unknown): Pais[] => {
  const t = topo as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  return (feature(t, t.objects.countries) as FeatureCollection<Polygon | MultiPolygon, { name: string }>).features;
};
let c110: Pais[] | null = null;
let c50: Pais[] | null = null;
const p110 = () => (c110 ??= paisesDe(mundo110));
const p50 = () => (c50 ??= paisesDe(mundo50));

const ALFA2 = Object.fromEntries(Object.entries(NUMERICO).map(([a, n]) => [n, a]));
export const nomePais = (iso2: string, alternativa = iso2) => NOME_PT[iso2] ?? alternativa;

export interface AreaMapa {
  readonly iso2: string;
  readonly nome: string;
  readonly d: string;
  readonly valor: number;
  /** 0 = sem dados; 1–5 = quintil do valor máximo. */
  readonly nivel: number;
}
export interface Coropletico {
  readonly largura: number;
  readonly altura: number;
  readonly contorno: string;
  readonly areas: readonly AreaMapa[];
  readonly maximo: number;
  readonly total: number;
}

/** Nível 1–5 em escala raiz quadrada: um país com 1 visita ainda se vê ao lado de um com 500. */
export function nivelDe(v: number, max: number): number {
  if (v <= 0 || max <= 0) return 0;
  return Math.min(5, Math.max(1, Math.ceil(Math.sqrt(v / max) * 5)));
}

/** Normaliza as chaves (alfa-2, maiúsculas) e soma repetidos; ignora o que não é país. */
export function normalizar(valores: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(valores)) {
    const c = k.trim().toUpperCase();
    if (!NUMERICO[c] || !Number.isFinite(v) || v <= 0) continue;
    out[c] = (out[c] ?? 0) + v;
  }
  return out;
}

const AFRICA = (f: Pais) => {
  const [lon, lat] = geoCentroid(f);
  return lon > -26 && lon < 60 && lat > -40 && lat < 38;
};

export function coropletico(valores: Readonly<Record<string, number>>, regiao: 'mundo' | 'africa' = 'mundo'): Coropletico {
  const v = normalizar(valores);
  const largura = regiao === 'mundo' ? 960 : 560;
  const altura = regiao === 'mundo' ? 500 : 600;
  const fonte = regiao === 'mundo' ? p110() : p50().filter(AFRICA);
  const proj =
    regiao === 'mundo'
      ? geoNaturalEarth1().fitExtent(
          [
            [4, 4],
            [largura - 4, altura - 4],
          ],
          { type: 'Sphere' },
        )
      : geoMercator().fitExtent(
          [
            [8, 8],
            [largura - 8, altura - 8],
          ],
          { type: 'FeatureCollection', features: fonte },
        );
  const caminho = geoPath(proj).digits(1);
  const maximo = Math.max(0, ...Object.values(v));
  const areas = fonte.flatMap((f) => {
    const d = caminho(f);
    const iso2 = ALFA2[String(f.id)] ?? '';
    if (!d) return [];
    const valor = v[iso2] ?? 0;
    return [{ iso2, nome: nomePais(iso2, f.properties?.name ?? ''), d, valor, nivel: nivelDe(valor, maximo) }];
  });
  return {
    largura,
    altura,
    contorno: regiao === 'mundo' ? (caminho({ type: 'Sphere' }) ?? '') : '',
    areas,
    maximo,
    total: Object.values(v).reduce((a, b) => a + b, 0),
  };
}

/** Cidades de Moçambique [longitude, latitude] (capitais provinciais e polos económicos). */
export const CIDADES_MZ: Readonly<Record<string, readonly [number, number]>> = {
  maputo: [32.5732, -25.9692],
  matola: [32.4589, -25.9622],
  xai: [33.6436, -25.0519],
  inhambane: [35.3833, -23.865],
  maxixe: [35.3469, -23.8597],
  chimoio: [33.4833, -19.1164],
  beira: [34.8389, -19.8436],
  tete: [33.5867, -16.1564],
  quelimane: [36.8883, -17.8786],
  nampula: [39.2666, -15.1165],
  nacala: [40.6728, -14.5428],
  pemba: [40.5178, -12.9608],
  lichinga: [35.2406, -13.3128],
  moatize: [33.7333, -16.1167],
  palma: [40.4742, -10.7769],
  vilankulo: [35.3167, -22.0],
  boane: [32.3267, -26.0453],
  marracuene: [32.6744, -25.7414],
};

export function chaveCidade(cidade: string): string {
  const s = cidade
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/cidade (de|da|do) /, '')
    .trim();
  if (s.startsWith('xai')) return 'xai';
  return s.split(/[\s,/-]+/)[0] ?? s;
}

export interface Bolha {
  readonly cidade: string;
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly n: number;
}
export interface MapaMocambique {
  readonly largura: number;
  readonly altura: number;
  readonly pais: string;
  readonly vizinhos: string;
  readonly bolhas: readonly Bolha[];
  /** Cidades que não estão na tabela de coordenadas (contam no total, sem ponto no mapa). */
  readonly semPonto: readonly { cidade: string; n: number }[];
}

/** Moçambique com uma bolha por cidade, de área proporcional à contagem. */
export function mapaMocambique(porCidade: readonly { cidade: string; n: number }[], largura = 420, altura = 640): MapaMocambique {
  const todos = p50();
  const mz = todos.find((f) => f.id === NUMERICO.MZ)!;
  const proj = geoMercator().fitExtent(
    [
      [24, 16],
      [largura - 16, altura - 16],
    ],
    mz,
  );
  const caminho = geoPath(proj).digits(1);
  const vizinhos = todos
    .filter((f) => f !== mz && ['710', '716', '454', '834', '894', '748', '450'].includes(String(f.id)))
    .map((f) => caminho(f) ?? '')
    .join('');
  const agrupado = new Map<string, { cidade: string; n: number }>();
  for (const { cidade, n } of porCidade) {
    const k = chaveCidade(cidade);
    const a = agrupado.get(k);
    agrupado.set(k, { cidade: a?.cidade ?? cidade, n: (a?.n ?? 0) + n });
  }
  const max = Math.max(1, ...[...agrupado.values()].map((c) => c.n));
  const bolhas: Bolha[] = [];
  const semPonto: { cidade: string; n: number }[] = [];
  for (const [k, c] of agrupado) {
    const xy = CIDADES_MZ[k] ? proj([CIDADES_MZ[k][0], CIDADES_MZ[k][1]]) : null;
    if (!xy) semPonto.push(c);
    else bolhas.push({ cidade: c.cidade, n: c.n, x: Math.round(xy[0]), y: Math.round(xy[1]), r: Math.round((4 + 26 * Math.sqrt(c.n / max)) * 10) / 10 });
  }
  bolhas.sort((a, b) => b.n - a.n);
  return { largura, altura, pais: caminho(mz) ?? '', vizinhos, bolhas, semPonto };
}
