'use client';

import { GerirLote } from '@/components/admin/registos/GerirLote';
import { gerirPerfil } from '@/lib/admin/equipa-actions';
import type { AccaoPerfil } from '@/lib/admin/equipa-gestao';

const ROTULOS: Record<AccaoPerfil, string> = { remover: 'Remover acesso', repor: 'Repor acesso', cancelar: 'Cancelar convite' };
const EXPLICA: Record<AccaoPerfil, string> = {
  remover: 'Deixa de entrar já, mesmo com a sessão aberta, e perde os módulos especiais. O nome continua no histórico e pode repor o acesso.',
  repor: 'Volta a entrar com a mesma palavra-passe e o mesmo papel. Os módulos especiais não voltam sozinhos.',
  cancelar: 'A ligação enviada deixa de funcionar e a conta por estrear é apagada. Pode convidar a mesma pessoa mais tarde.',
};
const UNIDADE = { um: 'pessoa', varios: 'pessoas', genero: 'a' } as const;

export function GerirPerfil({ id, nome, accoes, oportunidades }: { id: string; nome: string; accoes: readonly AccaoPerfil[]; oportunidades: number }) {
  return (
    <GerirLote
      form={`perfil-${id}`}
      accoes={accoes}
      ids={[id]}
      campos={{}}
      unidade={UNIDADE}
      rotulos={ROTULOS}
      explica={EXPLICA}
      corpo={(a) => (
        <ul role="list" className="mt-4 grid gap-1 text-sm font-medium">
          <li>{nome}</li>
          {a === 'remover' && oportunidades > 0 ? (
            <li>
              {oportunidades === 1 ? 'Tem 1 oportunidade aberta em seu nome' : `Tem ${oportunidades} oportunidades abertas em seu nome`}: ficam como estão. Atribua-as
              a outra pessoa no Pipeline.
            </li>
          ) : null}
        </ul>
      )}
      enviar={gerirPerfil}
    />
  );
}
