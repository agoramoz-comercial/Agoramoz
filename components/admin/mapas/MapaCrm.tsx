import { MapaCidadesMz, MapaPaises } from '@/components/admin/mapas/Mapas';
import { createSessionClient } from '@/lib/auth/client';
import { rotuloDoSetor } from '@/lib/diagnostic/mercado';

/**
 * MAPA-02 — Onde está o CRM: organizações por cidade (Moçambique) e por país,
 * e quantas pessoas temos. Contagens reais da base, lidas com a sessão de quem
 * vê (a colaboradora vê o mesmo que o CRM lhe mostra).
 */
export async function MapaCrm() {
  const sb = await createSessionClient();
  const [{ data: orgs }, { count: pessoas }, { count: decisores }] = await Promise.all([
    sb.from('organisations').select('cidade, country_code, sector').limit(10_000),
    sb.from('contacts').select('id', { count: 'exact', head: true }),
    sb.from('contacts').select('id', { count: 'exact', head: true }).eq('papel', 'decisor'),
  ]);
  const linhas = (orgs ?? []) as { cidade: string | null; country_code: string | null; sector: string | null }[];
  if (linhas.length === 0) return null;
  const porPais: Record<string, number> = {};
  const porCidade = new Map<string, number>();
  const porSetor = new Map<string, number>();
  for (const l of linhas) {
    const pais = (l.country_code ?? 'MZ').toUpperCase();
    porPais[pais] = (porPais[pais] ?? 0) + 1;
    if (pais === 'MZ' && l.cidade) porCidade.set(l.cidade.trim(), (porCidade.get(l.cidade.trim()) ?? 0) + 1);
    const s = l.sector ? rotuloDoSetor(l.country_code, l.sector) : 'Sem setor';
    porSetor.set(s, (porSetor.get(s) ?? 0) + 1);
  }
  const setores = [...porSetor].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxSetor = Math.max(1, ...setores.map((s) => s[1]));
  const kpis = [
    { r: 'Organizações', v: linhas.length },
    { r: 'Pessoas (contactos)', v: pessoas ?? 0 },
    { r: 'Decisores identificados', v: decisores ?? 0 },
    { r: 'Cidades em Moçambique', v: porCidade.size },
  ];
  return (
    <section aria-label="O CRM no mapa" className="mb-8 grid gap-4">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.r} className="border border-[color:var(--border)] p-4">
            <dd className="text-3xl font-medium tabular-nums">{k.v.toLocaleString('pt-PT')}</dd>
            <dt className="text-xs text-[color:var(--muted)]">{k.r}</dt>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <MapaCidadesMz titulo="Organizações por cidade" porCidade={[...porCidade].map(([cidade, n]) => ({ cidade, n }))} fonte="CRM AGORAMOZ (campo cidade)" />
        <div className="grid content-start gap-4">
          <figure className="grid gap-2 border border-[color:var(--border)] p-4">
            <figcaption className="font-medium">Organizações por setor</figcaption>
            {setores.map(([s, n]) => (
              <div key={s} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-2 text-sm">
                <span className="truncate">{s}</span>
                <span className="h-3 bg-[color:var(--border)]">
                  <span className="block h-full bg-[#2470b3]" style={{ width: `${(n / maxSetor) * 100}%` }} />
                </span>
                <span className="tabular-nums">{n}</span>
              </div>
            ))}
            <p className="text-xs text-[color:var(--muted)]">Fonte: CRM AGORAMOZ.</p>
          </figure>
          <MapaPaises
            titulo="Organizações por país"
            unidade="Organizações"
            valores={porPais}
            topo={5}
            fonte="CRM AGORAMOZ (país; vazio conta como Moçambique)"
          />
        </div>
      </div>
    </section>
  );
}
