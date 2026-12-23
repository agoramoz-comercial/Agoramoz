import Link from 'next/link';
import { AdminHeading } from '@/components/admin/primitives';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Feedback } from '@/components/admin/Feedback';
import { precoUsd } from '@/content/loja/catalogo';
import { abrirDiagnosticoCompleto } from '@/lib/admin/diagnostico-completo-actions';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { dbAdmin } from '@/lib/db/client';
import { nomesDosProdutos } from '@/lib/loja/produtos';
import { listarDiagnosticos } from '@/lib/diagnostico-completo/leitura';

export const metadata = { title: 'Diagnósticos completos' };

const ESTADO = { por_fazer: 'Por fazer', em_curso: 'Em curso', concluido: 'Concluído' } as const;
const quando = (s: string) => new Date(s).toLocaleString('pt-PT', { timeZone: 'Africa/Maputo', dateStyle: 'short', timeStyle: 'short' });

/** As compras pagas do Diagnóstico Completo e as entrevistas feitas a partir delas. */
export default async function DiagnosticosCompletosPage({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const sessao = await requireStaff();
  const q = await searchParams;
  const escreve = podeEscrever(sessao.papel);
  const lista = await listarDiagnosticos(await createSessionClient());
  const nomes = await nomesDosProdutos();
  const db = dbAdmin();
  const { data } = db
    ? await db
        .from('loja_encomendas')
        .select('id, produto_id, valor_cents, paga_em')
        .eq('estado', 'paga')
        .like('produto_id', 'diagnostico%')
        .order('paga_em', { ascending: false })
        .limit(100)
    : { data: [] };
  const abertas = new Set((lista ?? []).map((d) => d.encomenda_id));
  const porFazer = ((data ?? []) as { id: string; produto_id: string; valor_cents: number; paga_em: string }[]).filter((e) => !abertas.has(e.id));

  return (
    <>
      <AdminHeading
        titulo="Diagnósticos completos"
        descricao="Depois do pagamento PayPal o cliente recebe a ligação do Cal.com para marcar a videochamada. Na chamada, abra a entrevista aqui e preencha com o cliente; ao concluir, o relatório sai pronto para enviar em PDF."
      />
      <Feedback erro={q.erro} ok={q.ok} textos={{}} />

      <h2 className="mb-3 mt-2 text-lg font-semibold">Pagos, à espera da entrevista</h2>
      <ul className="mb-8 divide-y divide-[color:var(--border)] border-y border-[color:var(--border)] text-sm">
        {porFazer.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>
              {nomes[e.produto_id] ?? e.produto_id} · {precoUsd(e.valor_cents)} · pago {quando(e.paga_em)}
            </span>
            {escreve && (
              <form action={abrirDiagnosticoCompleto}>
                <input type="hidden" name="encomenda" value={e.id} />
                <BotaoEnviar aEnviar="A abrir…">Abrir entrevista</BotaoEnviar>
              </form>
            )}
          </li>
        ))}
        {porFazer.length === 0 && <li className="py-3 text-[color:var(--muted)]">Nenhum pagamento à espera.</li>}
      </ul>

      {escreve && (
        <form action={abrirDiagnosticoCompleto} className="mb-10 flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            Abrir sem compra (cliente que pagou por transferência, por exemplo)
            <input
              name="empresa"
              required
              maxLength={160}
              placeholder="Nome da empresa"
              className="h-10 w-72 rounded-md border border-[color:var(--border)] bg-transparent px-2"
            />
          </label>
          <BotaoEnviar aEnviar="A abrir…" variant="outline">
            Abrir entrevista
          </BotaoEnviar>
        </form>
      )}

      <h2 className="mb-3 text-lg font-semibold">Entrevistas</h2>
      {lista === null ? (
        <p role="status" className="border border-[color:var(--border)] px-4 py-3 text-sm">
          Não foi possível ler os diagnósticos. Confirme que a migração 0044 foi aplicada.
        </p>
      ) : (
        <ul className="divide-y divide-[color:var(--border)] border-y border-[color:var(--border)] text-sm">
          {lista.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <Link className="font-medium underline" href={`/admin/diagnosticos-completos/${d.id}`}>
                {d.empresa}
              </Link>
              <span className="flex items-center gap-4">
                <span className="text-[color:var(--muted)]">
                  {ESTADO[d.estado]} · {quando(d.actualizado_em)}
                </span>
                {d.estado === 'concluido' && (
                  <Link className="underline" href={`/admin/diagnostico-relatorio/${d.id}`}>
                    Relatório
                  </Link>
                )}
              </span>
            </li>
          ))}
          {lista.length === 0 && <li className="py-3 text-[color:var(--muted)]">Ainda não há entrevistas.</li>}
        </ul>
      )}
    </>
  );
}
