import { z } from 'zod';
import { TODOS_AGENTES, agentePorId, type AgenteZ } from '@/lib/admin/agentes';
import { AUTOMACOES, automacaoPorId, precisaAprovacaoNoFluxo, type Automacao } from './catalogo';

/**
 * ORQ-PLANO-01 — Um agente líder divide um objectivo em subagentes. Cada
 * subagente é uma tarefa entregue a um dos 56 agentes, pode depender de
 * outras e pode ligar-se a uma automação n8n do catálogo. A IA propõe; o
 * código confere que os agentes e as automações existem, que as dependências
 * não fazem ciclos e que nada corre sem aprovação humana.
 */

export const MAX_SUBAGENTES = 6;

export const pedidoOrquestraSchema = z.object({
  objectivo: z.string().trim().min(10, 'Descreva o objectivo (pelo menos 10 caracteres).').max(1200),
  lider: z
    .string()
    .regex(/^(AG-\d{2}|CF\d{2}|WX\d{2})$/)
    .default('AG-01'),
  contexto: z.string().max(6000).default(''),
});
export type PedidoOrquestra = z.infer<typeof pedidoOrquestraSchema>;

const subBruto = z.object({
  id: z.string(),
  nome: z.string().trim().min(2).max(80),
  agente: z.string(),
  tarefa: z.string().trim().min(5).max(600),
  depende: z.array(z.string()).max(MAX_SUBAGENTES).default([]),
  automacao: z.string().nullable().optional(),
  entrega: z.string().trim().min(2).max(300),
});

export const respostaOrquestraSchema = z.object({
  resumo: z.string().trim().min(5).max(1200),
  meta: z.string().trim().min(3).max(400),
  subagentes: z
    .array(subBruto)
    .min(1)
    .max(MAX_SUBAGENTES + 2),
  riscos: z.array(z.string().trim().min(3).max(300)).max(5).default([]),
});

export const SCHEMA_ORQUESTRA = z.toJSONSchema(respostaOrquestraSchema, {
  target: 'draft-7',
  io: 'input',
});

export interface Subagente {
  readonly id: string;
  readonly nome: string;
  readonly agente: string;
  readonly papel: string;
  readonly tarefa: string;
  readonly depende: readonly string[];
  readonly automacao: Automacao | null;
  readonly entrega: string;
  /** Nível no grafo: 0 começa logo; n espera pelos de nível < n. */
  readonly nivel: number;
  readonly aprovacao: boolean;
}

export interface PlanoOrquestra {
  readonly objectivo: string;
  readonly lider: { id: string; papel: string };
  readonly resumo: string;
  readonly meta: string;
  readonly subagentes: readonly Subagente[];
  readonly riscos: readonly string[];
  readonly avisos: readonly string[];
}

export function promptOrquestra(p: PedidoOrquestra, lider: AgenteZ, erroAnterior?: string): string {
  const agentes = TODOS_AGENTES.map((a) => `${a.id}: ${a.papel}`).join('\n');
  const automacoes = AUTOMACOES.map((a) => `${a.id}: ${a.nome} (${a.classe}; agente ${a.agente}) — ${a.descricao}`).join('\n');
  return [
    `És o agente ${lider.id} — ${lider.papel} — a orquestrar o trabalho na AGORAMOZ (consultoria em Moçambique).`,
    `Divide o OBJECTIVO em 2 a ${MAX_SUBAGENTES} subagentes. Cada subagente é uma tarefa concreta entregue a UM agente da lista, com o id S1, S2, …`,
    'Usa "depende" com os ids dos subagentes que têm de acabar antes (só anteriores). Liga um subagente a uma automação n8n só se ela servir mesmo; senão "automacao": null.',
    'Regras: não inventes números, clientes nem resultados; usa só o CONTEXTO. Nada é executado sem aprovação humana: propõe.',
    'Escreve em português de Portugal, curto e concreto. "meta" é o resultado mensurável do objectivo.',
    `AGENTES:\n${agentes}`,
    `AUTOMAÇÕES N8N PRONTAS:\n${automacoes}`,
    `CONTEXTO (só leitura):\n${p.contexto.trim() || 'Sem contexto adicional.'}`,
    `OBJECTIVO:\n<<<\n${p.objectivo.replace(/<<<|>>>/g, '')}\n>>>`,
    erroAnterior ? `A resposta anterior foi recusada: ${erroAnterior}. Corrige.` : '',
    'Responde SÓ com JSON: {"resumo", "meta", "subagentes": [{"id","nome","agente","tarefa","depende","automacao","entrega"}], "riscos"}.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Confere e arruma o que a IA devolveu. Lança se não houver nada aproveitável. */
export function montarPlano(r: z.infer<typeof respostaOrquestraSchema>, p: PedidoOrquestra, lider: AgenteZ): PlanoOrquestra {
  const avisos: string[] = [];
  const validos = r.subagentes.filter((s) => {
    if (agentePorId(s.agente)) return true;
    avisos.push(`O subagente «${s.nome}» foi retirado: o agente ${s.agente} não existe.`);
    return false;
  });
  if (validos.length > MAX_SUBAGENTES) avisos.push(`Ficaram os primeiros ${MAX_SUBAGENTES} subagentes.`);
  const lista = validos.slice(0, MAX_SUBAGENTES);
  // Ids estáveis S1…Sn pela ordem dada; as dependências seguem a renomeação.
  const novoId = new Map(lista.map((s, i) => [s.id, `S${i + 1}`]));
  const nivel = new Map<string, number>();
  const subagentes: Subagente[] = lista.map((s, i) => {
    const id = `S${i + 1}`;
    const depende = [...new Set(s.depende.map((d) => novoId.get(d)).filter((d): d is string => Boolean(d)))].filter((d) => {
      // Só dependências de subagentes anteriores: assim não há ciclos.
      const ok = Number(d.slice(1)) < i + 1;
      if (!ok) avisos.push(`${id} dependia de ${d}, que vem depois: dependência retirada.`);
      return ok;
    });
    const n = depende.length ? Math.max(...depende.map((d) => nivel.get(d) ?? 0)) + 1 : 0;
    nivel.set(id, n);
    let automacao: Automacao | null = null;
    if (s.automacao) {
      automacao = automacaoPorId(s.automacao) ?? null;
      if (!automacao) avisos.push(`A automação «${s.automacao}» não está no catálogo: ${id} fica sem automação.`);
    }
    const agente = agentePorId(s.agente)!;
    return {
      id,
      nome: s.nome,
      agente: agente.id,
      papel: agente.papel,
      tarefa: s.tarefa,
      depende,
      automacao,
      entrega: s.entrega,
      nivel: n,
      aprovacao: automacao ? precisaAprovacaoNoFluxo(automacao.classe) : false,
    };
  });
  if (!subagentes.length) throw new Error('sem subagentes válidos');
  return {
    objectivo: p.objectivo,
    lider: { id: lider.id, papel: lider.papel },
    resumo: r.resumo,
    meta: r.meta,
    subagentes,
    riscos: r.riscos,
    avisos,
  };
}

/** Os subagentes por nível, para desenhar o grafo da esquerda para a direita. */
export function porNivel(subs: readonly Subagente[]): Subagente[][] {
  const colunas: Subagente[][] = [];
  for (const s of subs) (colunas[s.nivel] ??= []).push(s);
  return colunas.filter(Boolean);
}
