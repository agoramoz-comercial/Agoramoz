import 'server-only';
import { agentePorId } from '@/lib/admin/agentes';
import { ErroMotor } from '@/lib/cursos/motor';
import { log } from '@/lib/log/logger';
import type { ChamarMotor } from '@/lib/propostas/ia/motor';
import { montarPlano, pedidoOrquestraSchema, promptOrquestra, respostaOrquestraSchema, SCHEMA_ORQUESTRA, type PlanoOrquestra } from './plano';

export type RespostaOrquestra = { ok: true; plano: PlanoOrquestra } | { ok: false; erro: string };

const MENSAGEM: Readonly<Record<string, string>> = {
  desligado: 'O motor dos agentes está desligado (AGENTES_ENGINE=nvidia e NVIDIA_API_KEY).',
  recusado: 'A NVIDIA recusou a chave (NVIDIA_API_KEY).',
  limite: 'Limite de pedidos da NVIDIA atingido. Tente daqui a pouco.',
  sem_saldo: 'A conta da NVIDIA está sem créditos.',
  timeout: 'O motor demorou demasiado a responder. Tente de novo.',
  resposta_invalida: 'O motor respondeu sem JSON válido. Tente de novo.',
};

/** ORQ-MOTOR-01 — O líder planeia; duas tentativas se o formato falhar. */
export async function planearOrquestra(entrada: unknown, motor: ChamarMotor): Promise<RespostaOrquestra> {
  const e = pedidoOrquestraSchema.safeParse(entrada);
  if (!e.success)
    return {
      ok: false,
      erro: e.error.issues[0]?.message ?? 'Pedido inválido.',
    };
  const lider = agentePorId(e.data.lider);
  if (!lider) return { ok: false, erro: 'Agente líder desconhecido.' };
  let erroAnterior: string | undefined;
  for (let t = 1; t <= 2; t += 1) {
    let bruto: unknown;
    try {
      bruto = await motor({
        tarefa: 'orquestra',
        prompt: promptOrquestra(e.data, lider, erroAnterior),
        schema: SCHEMA_ORQUESTRA,
      });
    } catch (err) {
      const codigo = err instanceof ErroMotor ? err.codigo : 'indisponivel';
      log.warn('orquestra.plano', { outcome: 'failed', reason: codigo });
      return {
        ok: false,
        erro: MENSAGEM[codigo] ?? 'O motor está indisponível neste momento.',
      };
    }
    const r = respostaOrquestraSchema.safeParse(bruto);
    if (r.success) {
      try {
        const plano = montarPlano(r.data, e.data, lider);
        log.info('orquestra.plano', {
          outcome: 'accepted',
          reason: `${lider.id}:${plano.subagentes.length}`,
        });
        return { ok: true, plano };
      } catch {
        erroAnterior = 'nenhum subagente usa um agente da lista';
        continue;
      }
    }
    erroAnterior = r.error.issues
      .slice(0, 4)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
  }
  return {
    ok: false,
    erro: 'O motor respondeu duas vezes fora do formato esperado. Tente de novo.',
  };
}
