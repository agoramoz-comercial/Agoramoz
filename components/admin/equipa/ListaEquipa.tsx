import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { ConfirmarEnvio } from '@/components/admin/ConfirmarEnvio';
import { DataHora, StateBadge } from '@/components/admin/primitives';
import { definirActivo, definirPapel } from '@/lib/admin/actions';
import { reenviarConvite } from '@/lib/admin/equipa-actions';
import { accoesPerfil, contarAdmins, situacaoDe, type ContaEquipa, type Perfil, type Situacao } from '@/lib/admin/equipa-gestao';
import { PAPEL } from '@/lib/admin/labels';
import { PAPEIS } from '@/lib/auth/session';
import { GerirPerfil } from './GerirPerfil';

const SITUACAO: Record<Situacao, string | null> = { activo: null, desactivado: 'Desactivado', convidado: 'Convite por aceitar', removido: 'Removido' };

/** As pessoas da equipa; `agora` vem de fora para o convite expirado se poder testar. */
export function ListaEquipa({
  perfis,
  contas,
  sessao,
  agora,
}: {
  perfis: readonly Perfil[];
  contas: readonly ContaEquipa[];
  sessao: { userId: string; papel: string };
  agora: number;
}) {
  const admin = sessao.papel === 'admin';
  const admins = contarAdmins(perfis);
  const linha = (p: Perfil) => {
    const s = situacaoDe(p);
    const conta = contas.find((c) => c.id === p.id);
    const expirado = s === 'convidado' && (!conta?.convite_expira_em || Date.parse(conta.convite_expira_em) <= agora);
    const accoes = accoesPerfil(p, sessao, admins);
    return (
      <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 border border-[color:var(--border)] p-5">
        <div className="min-w-0">
          <p className="font-medium">
            {p.display_name}
            {p.id === sessao.userId ? <span className="ml-2 text-xs text-[color:var(--muted)]">(você)</span> : null}
          </p>
          {conta ? <p className="mt-1 text-sm break-all text-[color:var(--muted)]">{conta.email}</p> : null}
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            {s === 'removido' ? 'Removido em ' : s === 'convidado' ? 'Convidado em ' : 'Desde '}
            <DataHora valor={s === 'removido' ? p.removido_em : s === 'convidado' ? p.convite_em : p.created_at} />
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <StateBadge rotulo={PAPEL[p.role]} />
          {SITUACAO[s] ? <span className="text-xs text-[color:var(--color-signal-600)]">{expirado ? 'Convite expirado' : SITUACAO[s]}</span> : null}

          {admin && (s === 'activo' || s === 'desactivado') ? (
            <form action={definirPapel} className="flex items-center gap-2">
              <input type="hidden" name="id" value={p.id} />
              <label htmlFor={`papel-${p.id}`} className="sr-only">
                Papel de {p.display_name}
              </label>
              <select
                id={`papel-${p.id}`}
                name="papel"
                defaultValue={p.role}
                className="min-h-11 rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3 text-sm"
              >
                {PAPEIS.map((v) => (
                  <option key={v} value={v}>
                    {PAPEL[v]!.texto}
                  </option>
                ))}
              </select>
              <BotaoEnviar variant="outline" size="sm" aEnviar="A guardar…">
                Guardar
              </BotaoEnviar>
            </form>
          ) : null}

          {admin && p.id !== sessao.userId && (s === 'activo' || s === 'desactivado') ? (
            <form action={definirActivo}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="activo" value={p.active ? 'nao' : 'sim'} />
              {p.active ? (
                <ConfirmarEnvio
                  variant="ghost"
                  pergunta={`Desactivar ${p.display_name}? Perde o acesso ao admin.`}
                  confirmar="Sim, desactivar"
                  aEnviar="A desactivar…"
                >
                  Desactivar
                </ConfirmarEnvio>
              ) : (
                <BotaoEnviar variant="ghost" size="sm" aEnviar="A reactivar…">
                  Reactivar
                </BotaoEnviar>
              )}
            </form>
          ) : null}

          {admin && s === 'convidado' ? (
            <form action={reenviarConvite}>
              <input type="hidden" name="id" value={p.id} />
              <BotaoEnviar variant="outline" size="sm" aEnviar="A enviar…">
                Reenviar convite
              </BotaoEnviar>
            </form>
          ) : null}
          <GerirPerfil id={p.id} nome={p.display_name} accoes={accoes} oportunidades={conta?.oportunidades ?? 0} />
        </div>
      </li>
    );
  };

  const removidos = perfis.filter((p) => p.removido_em);
  return (
    <>
      <ul className="flex flex-col gap-4">{perfis.filter((p) => !p.removido_em).map(linha)}</ul>
      {removidos.length > 0 ? (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-medium">Removidos ({removidos.length})</summary>
          <ul className="mt-4 flex flex-col gap-4">{removidos.map(linha)}</ul>
        </details>
      ) : null}
    </>
  );
}
