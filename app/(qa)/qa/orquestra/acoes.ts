'use server';

import { AUTOMACOES, workflowN8n } from '@/lib/orquestra/catalogo';
import { montarPlano, pedidoOrquestraSchema } from '@/lib/orquestra/plano';
import { agentePorId } from '@/lib/admin/agentes';
import type { RespostaAutomacao, RespostaPlaneamento } from '@/lib/admin/orquestra-actions';

/** Respostas simuladas para o QA visual (dados de EXEMPLO). */
function fora() {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV !== undefined) throw new Error('indisponível');
}

export async function planearQa(entrada: unknown): Promise<RespostaPlaneamento> {
  fora();
  const p = pedidoOrquestraSchema.parse(entrada);
  const plano = montarPlano(
    {
      resumo: 'EXEMPLO — três frentes em paralelo: prospecção, oferta e seguimento, com o relatório semanal a medir o avanço.',
      meta: 'EXEMPLO — 3 contratos assinados até 31/03',
      riscos: ['EXEMPLO — lista de prospects curta para o sector'],
      subagentes: [
        {
          id: 'S1',
          nome: 'Mapa de prospects',
          agente: 'AG-05',
          tarefa: 'Listar 30 empresas de logística com a dor certa.',
          depende: [],
          automacao: null,
          entrega: 'Lista priorizada',
        },
        {
          id: 'S2',
          nome: 'Triagem dos leads',
          agente: 'AG-06',
          tarefa: 'Classificar os leads que chegam pelo diagnóstico.',
          depende: [],
          automacao: 'lead-triagem',
          entrega: 'Prioridades',
        },
        {
          id: 'S3',
          nome: 'Oferta do diagnóstico',
          agente: 'AG-08',
          tarefa: 'Desenhar a oferta para logística.',
          depende: ['S1'],
          automacao: null,
          entrega: 'Oferta em 1 página',
        },
        {
          id: 'S4',
          nome: 'Seguimento das propostas',
          agente: 'AG-15',
          tarefa: 'Seguir cada proposta ao 3.º dia.',
          depende: ['S2', 'S3'],
          automacao: 'proposta-seguimento',
          entrega: 'E-mails aprovados',
        },
        {
          id: 'S5',
          nome: 'Relatório semanal',
          agente: 'AG-01',
          tarefa: 'Medir o avanço todas as segundas.',
          depende: ['S4'],
          automacao: 'relatorio-semanal',
          entrega: 'Relatório',
        },
      ],
    },
    p,
    agentePorId(p.lider)!,
  );
  return { ok: true, plano, registadas: 0, aviso: 'Pré-visualização: nada foi registado.' };
}

export async function prepararQa(entrada: unknown): Promise<RespostaAutomacao> {
  fora();
  const id = (entrada as { id?: string })?.id;
  const a = AUTOMACOES.find((x) => x.id === id);
  if (!a) return { ok: false, erro: 'Automação desconhecida.' };
  return { ok: true, modo: 'simulado', workflow: workflowN8n(a, 'https://agoramoz.com') };
}
