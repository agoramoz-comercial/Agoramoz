import Image from 'next/image';
import Link from 'next/link';
import { AdminHeading } from '@/components/admin/primitives';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Feedback } from '@/components/admin/Feedback';
import { NovoCliente, TrocarLogo } from '@/components/admin/casos/CarregarLogo';
import { Carrossel } from '@/components/casos/Carrossel';
import { apagarCliente, apagarSector, criarSector, guardarCliente, guardarSector } from '@/lib/admin/casos-actions';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { lerCasos } from '@/lib/casos/dados';

export const metadata = { title: 'Casos' };

const OK = {
  sector: 'Sector criado.',
  guardado: 'Sector guardado.',
  apagado: 'Sector apagado.',
  cliente: 'Empresa guardada.',
  removido: 'Empresa removida.',
} as const;
const campo = 'h-10 rounded-md border border-[color:var(--border)] bg-transparent px-2';

/**
 * Casos: sectores de actuação e, em cada sector, as empresas clientes com o
 * logótipo sem fundo. O site mostra-os em /casos num carrossel automático.
 */
export default async function CasosAdminPage({ searchParams }: { searchParams: Promise<{ sector?: string; ok?: string; erro?: string }> }) {
  const sessao = await requireStaff();
  const escreve = podeEscrever(sessao.papel);
  const q = await searchParams;
  const sectores = await lerCasos();
  const activo = sectores.find((s) => s.id === q.sector) ?? sectores[0];

  return (
    <>
      <AdminHeading
        titulo="Casos"
        descricao="Sectores de actuação e as empresas clientes de cada um. Os logótipos (PNG ou WebP sem fundo) aparecem em /casos num carrossel automático. Publique só clientes que autorizaram o uso do logótipo."
      />
      <Feedback erro={q.erro} ok={q.ok} textos={OK} />

      {sectores.length === 0 && (
        <p className="mb-6 rounded-md border border-[color:var(--border)] p-4 text-sm">
          Ainda não há sectores. Se a migração 0045 não foi aplicada, aplique-a primeiro; depois crie o primeiro sector abaixo.
        </p>
      )}

      <nav aria-label="Sectores" className="mb-6 flex flex-wrap gap-2">
        {sectores.map((s) => {
          const n = s.clientes.length;
          return (
            <Link
              key={s.id}
              href={`/admin/casos?sector=${s.id}`}
              aria-current={s.id === activo?.id ? 'page' : undefined}
              className={`rounded-full border px-3 py-1.5 text-sm ${s.id === activo?.id ? 'border-black bg-black text-white' : 'border-[color:var(--border)] hover:bg-black/5'} ${s.visivel ? '' : 'opacity-60'}`}
            >
              {s.nome_pt} <span className="tabular-nums opacity-70">· {n}</span>
            </Link>
          );
        })}
      </nav>

      {activo && (
        <div className="grid gap-8">
          <section className="rounded-lg border border-[color:var(--border)] p-4">
            <h2 className="text-lg font-semibold">Pré-visualização do carrossel</h2>
            <p className="mb-4 text-xs text-[color:var(--muted)]">Assim aparece em /casos#{activo.id}. Só entram empresas visíveis com logótipo.</p>
            {activo.clientes.some((c) => c.visivel && c.logo) ? (
              <Carrossel logos={activo.clientes.filter((c) => c.visivel && c.logo).map((c) => ({ id: c.id, nome: c.nome, logo: c.logo!, url: c.url }))} />
            ) : (
              <p className="text-sm text-[color:var(--muted)]">Sem logótipos: o site mostra «Em preparação».</p>
            )}
          </section>

          <section className="rounded-lg border border-[color:var(--border)] p-4">
            <h2 className="mb-3 text-lg font-semibold">Empresas em «{activo.nome_pt}»</h2>
            <ul className="grid gap-3">
              {activo.clientes.map((c) => (
                <li key={c.id} className="grid gap-3 rounded-md border border-[color:var(--border)] p-3 md:grid-cols-[140px_1fr]">
                  <div className="flex h-16 items-center justify-center rounded bg-[repeating-conic-gradient(#0000000d_0_25%,transparent_0_50%)] bg-[length:12px_12px]">
                    {c.logo ? (
                      <Image src={c.logo} alt={c.nome} width={120} height={48} className="h-12 w-auto max-w-[120px] object-contain" />
                    ) : (
                      <span className="text-xs text-[color:var(--muted)]">Sem logótipo</span>
                    )}
                  </div>
                  <div>
                    <form action={guardarCliente} className="flex flex-wrap items-end gap-3">
                      <input type="hidden" name="sector" value={activo.id} />
                      <input type="hidden" name="id" value={c.id} />
                      <label className="grid gap-1 text-sm">
                        Empresa
                        <input name="nome" defaultValue={c.nome} required disabled={!escreve} className={campo} />
                      </label>
                      <label className="grid gap-1 text-sm">
                        Ligação
                        <input name="url" defaultValue={c.url ?? ''} placeholder="https://" disabled={!escreve} className={campo} />
                      </label>
                      <label className="grid gap-1 text-sm">
                        Ordem
                        <input name="ordem" type="number" defaultValue={c.ordem} disabled={!escreve} className={`${campo} w-20`} />
                      </label>
                      <label className="flex min-h-10 items-center gap-2 text-sm">
                        <input type="checkbox" name="visivel" defaultChecked={c.visivel} disabled={!escreve} className="size-4" /> Visível
                      </label>
                      {escreve && (
                        <BotaoEnviar size="sm" aEnviar="A guardar…">
                          Guardar
                        </BotaoEnviar>
                      )}
                    </form>
                    {escreve && (
                      <div className="mt-2 flex items-center gap-4">
                        <TrocarLogo sector={activo.id} cliente={c.id} />
                        <form action={apagarCliente}>
                          <input type="hidden" name="sector" value={activo.id} />
                          <input type="hidden" name="id" value={c.id} />
                          <button type="submit" className="text-xs text-[#b42318] underline">
                            Remover
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </li>
              ))}
              {activo.clientes.length === 0 && <li className="text-sm text-[color:var(--muted)]">Ainda sem empresas neste sector.</li>}
            </ul>
            {escreve && (
              <div className="mt-5 border-t border-[color:var(--border)] pt-4">
                <h3 className="mb-3 font-medium">Adicionar empresa</h3>
                <NovoCliente sector={activo.id} />
              </div>
            )}
          </section>

          <section className="rounded-lg border border-[color:var(--border)] p-4">
            <h2 className="mb-3 text-lg font-semibold">Dados do sector</h2>
            <form action={guardarSector} className="grid gap-3 md:grid-cols-2">
              <input type="hidden" name="id" value={activo.id} />
              <label className="grid gap-1 text-sm">
                Nome (PT)
                <input name="nome_pt" defaultValue={activo.nome_pt} required disabled={!escreve} className={campo} />
              </label>
              <label className="grid gap-1 text-sm">
                Nome (EN)
                <input name="nome_en" defaultValue={activo.nome_en} disabled={!escreve} className={campo} />
              </label>
              <label className="grid gap-1 text-sm">
                Descrição (PT)
                <textarea
                  name="descricao_pt"
                  defaultValue={activo.descricao_pt}
                  maxLength={400}
                  rows={3}
                  disabled={!escreve}
                  className={`${campo} h-auto py-2`}
                />
              </label>
              <label className="grid gap-1 text-sm">
                Descrição (EN)
                <textarea
                  name="descricao_en"
                  defaultValue={activo.descricao_en}
                  maxLength={400}
                  rows={3}
                  disabled={!escreve}
                  className={`${campo} h-auto py-2`}
                />
              </label>
              <div className="flex flex-wrap items-end gap-4">
                <label className="grid gap-1 text-sm">
                  Ordem
                  <input name="ordem" type="number" defaultValue={activo.ordem} disabled={!escreve} className={`${campo} w-20`} />
                </label>
                <label className="flex min-h-10 items-center gap-2 text-sm">
                  <input type="checkbox" name="visivel" defaultChecked={activo.visivel} disabled={!escreve} className="size-4" /> Visível no site
                </label>
                {escreve && <BotaoEnviar aEnviar="A guardar…">Guardar sector</BotaoEnviar>}
              </div>
            </form>
            {escreve && (
              <form action={apagarSector} className="mt-4 border-t border-[color:var(--border)] pt-3">
                <input type="hidden" name="id" value={activo.id} />
                <button type="submit" className="text-xs text-[#b42318] underline">
                  Apagar este sector e as suas empresas
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      {escreve && (
        <section className="mt-8 rounded-lg border border-[color:var(--border)] p-4">
          <h2 className="mb-3 text-lg font-semibold">Novo sector</h2>
          <form action={criarSector} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">
              Nome (PT)
              <input name="nome_pt" required minLength={2} maxLength={80} className={campo} />
            </label>
            <label className="grid gap-1 text-sm">
              Nome (EN)
              <input name="nome_en" maxLength={80} className={campo} />
            </label>
            <label className="grid gap-1 text-sm">
              Ordem
              <input name="ordem" type="number" defaultValue={sectores.length + 1} className={`${campo} w-20`} />
            </label>
            <BotaoEnviar aEnviar="A criar…">Criar sector</BotaoEnviar>
          </form>
        </section>
      )}
    </>
  );
}
