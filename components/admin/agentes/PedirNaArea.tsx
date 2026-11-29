import type { Sessao } from '@/lib/auth/session';
import { perguntarNaArea } from '@/lib/admin/agentes-actions';
import { SUGERIDOS, agentesResumo, type Area } from '@/lib/admin/agentes-areas';
import { PerguntarAgente } from './PerguntarAgente';

/** AG-PAINEL-01 — «Pedir a um agente» numa área (só admin e comercial veem o formulário). */
export function PedirNaArea({ sessao, area, alvo, contexto }: { sessao: Sessao; area: Area; alvo: string; contexto: string }) {
  if (sessao.papel !== 'admin' && sessao.papel !== 'comercial') return null;
  return (
    <PerguntarAgente
      compacto
      area={area}
      alvo={alvo}
      contexto={contexto}
      agentes={agentesResumo()}
      sugeridos={SUGERIDOS[area]}
      perguntar={perguntarNaArea}
    />
  );
}
