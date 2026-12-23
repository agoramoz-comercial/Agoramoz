import { ConvidarPessoa } from '@/components/admin/equipa/ConvidarPessoa';
import { ListaEquipa } from '@/components/admin/equipa/ListaEquipa';
import { Feedback } from '@/components/admin/Feedback';
import { AdminHeading, EmptyState } from '@/components/admin/primitives';
import type { ContaEquipa, Perfil } from '@/lib/admin/equipa-gestao';
import { PAPEL } from '@/lib/admin/labels';
import { createSessionClient } from '@/lib/auth/client';
import { PAPEIS, requireStaff } from '@/lib/auth/session';

export const metadata = { title: 'Equipa' };

const OK = {
  papel: 'Papel actualizado.',
  estado: 'Acesso actualizado.',
  convidado: 'Convite enviado por e-mail.',
  reenviado: 'Convite reenviado. A ligação anterior deixou de funcionar.',
  remover: 'Acesso removido.',
  repor: 'Acesso reposto.',
  cancelar: 'Convite cancelado.',
  '1': 'Registado.',
};

async function agora(): Promise<number> {
  return Date.now();
}

/** Quem tem acesso e com que papel. Uma conta sem perfil aqui está autenticada e não vê rigorosamente nada. */
export default async function EquipaPage({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const { erro, ok } = await searchParams;
  const sessao = await requireStaff();
  const admin = sessao.papel === 'admin';
  const sb = await createSessionClient();
  const [{ data, error }, contas] = await Promise.all([
    sb.from('profiles').select('id, display_name, role, active, created_at, convite_em, removido_em').order('display_name'),
    // E-mails e oportunidades abertas: a base só os dá a administradores.
    admin ? sb.rpc('equipa_contas') : Promise.resolve({ data: [] }),
  ]);
  const perfis = (data ?? []) as Perfil[];

  return (
    <>
      <AdminHeading titulo="Equipa" descricao="Convide pessoas por e-mail, decida o que cada uma pode fazer e remova acessos." />
      <Feedback erro={erro} ok={ok} textos={OK} />

      {admin ? (
        <ConvidarPessoa papeis={PAPEIS.map((v) => ({ valor: v, texto: PAPEL[v]!.texto }))} />
      ) : (
        <p className="mb-8 text-sm text-[color:var(--muted)]">Só a administração altera a equipa. Vê a lista, não a pode mudar.</p>
      )}

      {error || perfis.length === 0 ? (
        <EmptyState titulo="Não foi possível ler a equipa." descricao="Recarregue a página. Se continuar, confirme que a migração 0050 foi aplicada." />
      ) : (
        <ListaEquipa perfis={perfis} contas={(contas.data ?? []) as ContaEquipa[]} sessao={sessao} agora={await agora()} />
      )}
    </>
  );
}
