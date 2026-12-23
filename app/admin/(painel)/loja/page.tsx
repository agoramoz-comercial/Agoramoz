import Link from 'next/link';
import { AdminHeading } from '@/components/admin/primitives';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Feedback } from '@/components/admin/Feedback';
import { GerirProduto } from '@/components/admin/loja/GerirProduto';
import { CarregarSkill } from '@/components/admin/loja/CarregarSkill';
import { precoUsd } from '@/content/loja/catalogo';
import { accoesProduto } from '@/lib/admin/loja-gestao';
import { guardarProduto, removerFicheiro } from '@/lib/admin/loja-actions';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { dbAdmin } from '@/lib/db/client';
import { compraDisponivel, LIMITE_ANEXOS_BYTES } from '@/lib/loja/servidor';
import { PAGOS_LIGADOS, caminhoPagos } from '@/lib/loja/rotas';
import { todosProdutos } from '@/lib/loja/produtos';

export const metadata = { title: 'Loja' };

interface Linha {
  id: string;
  produto_id: string;
  valor_cents: number;
  estado: string;
  idioma: string;
  contact_id: string | null;
  deal_id: string | null;
  downloads: number;
  created_at: string;
  paga_em: string | null;
}

const ESTADO: Record<string, string> = {
  criada: 'Por pagar',
  paga: 'Paga',
  reembolsada: 'Reembolsada',
  recusada: 'Recusada',
  cancelada: 'Cancelada',
};

/**
 * Encomendas da Skills Store. A tabela não tem políticas RLS para a sessão:
 * lê-se pelo cliente do servidor, só depois de confirmar que é da equipa.
 * Cada venda paga já está no CRM (contacto + oportunidade «ganho»).
 */
const OK = { guardado: 'Produto guardado. A loja já mostra o novo preço.', removido: 'Ficheiro removido.',
  criado: 'Produto criado, ainda fora da loja. Reveja-o e carregue em «Pôr na loja».',
  textos: 'Textos guardados. Aparecem no site quando a página e o produto estiverem ligados.',
  retirar: 'Produto retirado da loja.',
  repor: 'Produto na loja. Confirme o preço para ligar o pagamento.',
  eliminar: 'Produto eliminado de vez.',
} as const;
const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;

export default async function LojaAdminPage({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sessao = await requireStaff();
  const q = await searchParams;
  const escreve = podeEscrever(sessao.papel);
  const produtos = await todosProdutos();
  const nomes = new Map(produtos.map((p) => [p.id, p.nome]));
  const db = dbAdmin();
  const { data, error } = db
    ? await db
        .from('loja_encomendas')
        .select('id, produto_id, valor_cents, estado, idioma, contact_id, deal_id, downloads, created_at, paga_em')
        .order('created_at', { ascending: false })
        .limit(200)
    : { data: null, error: { code: 'sem-db' } };
  const linhas = (data ?? []) as Linha[];
  const comEncomendas = new Set(linhas.map((l) => l.produto_id));
  const pagas = linhas.filter((l) => l.estado === 'paga');
  const total = pagas.reduce((s, l) => s + l.valor_cents, 0);

  return (
    <>
      <AdminHeading
        titulo="Loja"
        descricao="Produtos, preços e vendas (PayPal). Crie, edite ou retire produtos sem mexer no código. Cada venda paga cria o contacto e uma oportunidade «ganho», que entra logo na fila de Facturação. As skills estão desligadas da venda."
      />
      <Feedback erro={q.erro} ok={q.ok} textos={OK} />

      <div className="mb-3 mt-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Produtos</h2>
        {escreve && (
          <Link href="/admin/loja/novo" className="inline-flex min-h-11 items-center rounded-full border border-[color:var(--border)] px-4 text-sm font-medium">
            + Novo produto
          </Link>
        )}
      </div>
      {PAGOS_LIGADOS ? null : (
        <p className="mb-4 max-w-3xl border border-[color:var(--border)] px-4 py-3 text-sm">
          <b>A página pública está desligada.</b> Pode preparar produtos, textos e preços, mas nada aparece no site nem se pode comprar até a página voltar a ser
          ligada.
        </p>
      )}
      <p className="mb-4 max-w-3xl text-sm text-[color:var(--muted)]">
        O botão «Pagar com PayPal» aparece quando o preço está confirmado e, nas skills e pacotes, há pelo menos um ficheiro. Depois do pagamento o cliente
        recebe por e-mail os ficheiros em anexo (até {mb(LIMITE_ANEXOS_BYTES)} no total) e, sempre, uma ligação privada de download (7 dias, 5 transferências).
      </p>
      <div className="mb-10 grid gap-4 lg:grid-cols-2">
        {produtos.map((p) => {
          const aVenda = !p.retirado && compraDisponivel(p);
          const precisaFicheiro = p.tipo !== 'servico' && p.ficheirosLoja.length === 0;
          return (
            <section key={p.id} className="rounded-lg border border-[color:var(--border)] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold">{p.nome}</h3>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${aVenda ? 'bg-[#00BE64]/15 text-[#067647]' : 'bg-black/5'}`}>
                  {p.retirado ? 'Fora da loja' : aVenda ? 'À venda' : p.precoConfirmado ? (precisaFicheiro ? 'Falta o ficheiro' : 'Loja desligada') : 'Preço por confirmar'}
                </span>
              </div>
              <p className="mt-1 text-xs text-[color:var(--muted)]">
                {p.tipo === 'servico' ? 'Serviço (e-mail com ligação para marcar)' : p.tipo === 'pacote' ? 'Pacote (download)' : 'Skill (download)'}
                {p.actualizadoEm
                  ? ` · alterado ${new Date(p.actualizadoEm).toLocaleString('pt-PT', { timeZone: 'Africa/Maputo' })}`
                  : ' · ainda com o preço proposto'}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                {escreve && (
                  <Link href={`/admin/loja/${p.id}`} className="inline-flex min-h-9 items-center rounded-full border border-[color:var(--border)] px-3 text-sm font-medium">
                    Editar textos
                  </Link>
                )}
                <GerirProduto id={p.id} nome={p.nome} accoes={accoesProduto(p, sessao.papel, comEncomendas.has(p.id))} />
                {PAGOS_LIGADOS && !p.retirado && (
                  <a href={caminhoPagos('pt', p.id)} target="_blank" rel="noopener" className="underline">
                    Ver no site
                  </a>
                )}
              </div>
              <form action={guardarProduto} className="mt-3 flex flex-wrap items-end gap-3">
                <input type="hidden" name="produto" value={p.id} />
                <label className="grid gap-1 text-sm">
                  Preço (USD)
                  <input
                    name="preco"
                    inputMode="decimal"
                    key={p.precoCents}
                    defaultValue={(p.precoCents / 100).toFixed(p.precoCents % 100 ? 2 : 0)}
                    disabled={!escreve}
                    className="h-10 w-28 rounded-md border border-[color:var(--border)] bg-transparent px-2 tabular-nums"
                  />
                </label>
                <label className="flex min-h-10 items-center gap-2 text-sm">
                  <input type="checkbox" name="confirmado" defaultChecked={p.precoConfirmado} disabled={!escreve} className="size-4" />
                  Preço confirmado (liga a compra)
                </label>
                {escreve && <BotaoEnviar aEnviar="A guardar…">Guardar</BotaoEnviar>}
              </form>
              {p.tipo !== 'servico' && (
                <div className="mt-4 border-t border-[color:var(--border)] pt-3">
                  <p className="text-sm font-medium">Ficheiros entregues ao cliente</p>
                  <ul className="mt-2 grid gap-1 text-sm">
                    {p.ficheirosLoja.map((f) => (
                      <li key={f.path} className="flex items-center justify-between gap-3">
                        <span className="truncate">
                          {f.nome} <span className="text-[color:var(--muted)]">({mb(f.bytes)})</span>
                        </span>
                        {escreve && (
                          <form action={removerFicheiro}>
                            <input type="hidden" name="produto" value={p.id} />
                            <input type="hidden" name="path" value={f.path} />
                            <button type="submit" className="text-xs underline">
                              Remover
                            </button>
                          </form>
                        )}
                      </li>
                    ))}
                    {p.ficheirosLoja.length === 0 && <li className="text-[color:var(--muted)]">Nenhum ficheiro: a compra fica desligada.</li>}
                  </ul>
                  {escreve && (
                    <div className="mt-3">
                      <CarregarSkill produtoId={p.id} />
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <h2 className="mb-3 text-lg font-semibold">Encomendas</h2>
      {error ? (
        <p role="status" className="border border-[color:var(--border)] px-4 py-3 text-sm">
          Não foi possível ler as encomendas. Confirme que a migração 0041 foi aplicada.
        </p>
      ) : (
        <>
          <p className="mb-4 text-sm">
            {pagas.length} venda(s) paga(s) · {precoUsd(total)} nas últimas 200 encomendas.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[color:var(--border)]">
                  <th className="py-2 pr-4">Data</th>
                  <th className="py-2 pr-4">Produto</th>
                  <th className="py-2 pr-4">Valor</th>
                  <th className="py-2 pr-4">Estado</th>
                  <th className="py-2 pr-4">Downloads</th>
                  <th className="py-2 pr-4">CRM</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.id} className="border-b border-[color:var(--border)]">
                    <td className="py-2 pr-4 tabular-nums">{new Date(l.created_at).toLocaleString('pt-PT', { timeZone: 'Africa/Maputo' })}</td>
                    <td className="py-2 pr-4">{nomes.get(l.produto_id) ?? l.produto_id}</td>
                    <td className="py-2 pr-4 tabular-nums">{precoUsd(l.valor_cents)}</td>
                    <td className="py-2 pr-4">{ESTADO[l.estado] ?? l.estado}</td>
                    <td className="py-2 pr-4 tabular-nums">{l.downloads}</td>
                    <td className="py-2 pr-4">
                      {l.deal_id ? (
                        <Link className="underline" href={`/admin/oportunidades/${l.deal_id}`}>
                          Oportunidade
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
                {linhas.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-[color:var(--muted)]">
                      Ainda não há encomendas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
