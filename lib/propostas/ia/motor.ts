import { serverEnv } from "@/lib/config/env";
import { log } from "@/lib/log/logger";
import {
  criarMotor,
  ErroMotor,
  lerResposta,
  type CodigoMotor,
} from "@/lib/cursos/motor";
import { lerWebsite } from "./leitor";
import {
  montar,
  pedidoSchema,
  promptProposta,
  respostaSchema,
  SCHEMA_PROPOSTA,
  type Dossier,
} from "./gerar";
import type { Proposta } from "../modelo";

/**
 * O motor das propostas: a função `agoramoz_llm` da app AGORAMOZ Proposal
 * Engine (Base44), com o mesmo contrato da dos cursos (docs/PROPOSTAS-IA.md).
 * O cliente HTTP é o dos cursos; só a configuração e as mensagens mudam.
 */

export type ChamarMotor = (pedido: {
  tarefa: string;
  prompt: string;
  schema: object;
}) => Promise<unknown>;

export function motorPropostasLigado(): boolean {
  try {
    const env = serverEnv();
    if (env.PROPOSTAS_ENGINE === "nvidia") return Boolean(env.NVIDIA_API_KEY);
    return (
      env.PROPOSTAS_ENGINE === "base44" &&
      Boolean(env.PROPOSTAS_FUNCTION_URL && env.PROPOSTAS_CHAVE)
    );
  } catch {
    return false;
  }
}

const MENSAGEM: Readonly<Record<CodigoMotor, string>> = {
  desligado:
    "O motor das propostas está desligado: falta PROPOSTAS_ENGINE (base44 ou nvidia) e as variáveis do motor na Vercel (docs/PROPOSTAS-IA.md).",
  timeout: "O motor demorou demasiado a responder. Tente de novo.",
  recusado:
    "O motor recusou o pedido: confirme a chave (NVIDIA_API_KEY, ou PROPOSTAS_CHAVE igual ao AGORAMOZ_CHAVE no Base44).",
  indisponivel: "O motor está indisponível neste momento.",
  resposta_invalida: "O motor respondeu sem JSON válido. Tente de novo.",
  sem_saldo: "O motor está sem créditos de IA.",
  limite: "Limite de pedidos do motor atingido. Tente daqui a pouco.",
};

export function criarMotorPropostas(): ChamarMotor {
  if (!motorPropostasLigado()) throw new ErroMotor("desligado");
  const env = serverEnv();
  if (env.PROPOSTAS_ENGINE === "nvidia") {
    const nvidia = criarMotorNvidia({
      chave: env.NVIDIA_API_KEY!,
      modelo: env.NVIDIA_MODEL,
      baseUrl: env.NVIDIA_BASE_URL,
      ...(env.KIMI_API_KEY ? { tempoMs: 150_000 } : {}),
    });
    if (!env.KIMI_API_KEY) return nvidia;
    // O Kimi (sem raciocínio, JSON forçado) responde primeiro: é mais rápido. A NVIDIA fica de reserva.
    const kimi = criarMotorNvidia({
      chave: env.KIMI_API_KEY,
      modelo: env.KIMI_MODEL,
      baseUrl: env.KIMI_BASE_URL,
      tempoMs: 120_000,
      kimi: true,
    });
    return async (pedido) => {
      try {
        return await kimi(pedido);
      } catch (err) {
        const codigo = err instanceof ErroMotor ? err.codigo : "indisponivel";
        if (!["resposta_invalida", "indisponivel", "timeout", "limite", "sem_saldo"].includes(codigo)) throw err;
        log.warn("propostas.ia", { outcome: "retry", reason: `kimi_${codigo}`, motor: "nvidia" });
        return nvidia(pedido);
      }
    };
  }
  const m = criarMotor({
    url: env.PROPOSTAS_FUNCTION_URL!,
    chave: env.PROPOSTAS_CHAVE!,
  });
  // O contrato é o mesmo; a função do Base44 não olha para a tarefa.
  return (pedido) => m(pedido as Parameters<typeof m>[0]);
}

export type RespostaGerar =
  | {
      readonly ok: true;
      readonly proposta: Proposta;
      readonly dossier: Dossier;
    }
  | { readonly ok: false; readonly erro: string };

/** Lê o website, pede a proposta ao motor (uma segunda vez se o JSON não servir) e monta-a. */
export async function gerarPropostaIA(
  entrada: unknown,
  deps: { motor: ChamarMotor; fetch?: typeof fetch; hoje: string },
): Promise<RespostaGerar> {
  const e = pedidoSchema.safeParse(entrada);
  if (!e.success)
    return {
      ok: false,
      erro: e.error.issues[0]?.message ?? "Pedido inválido.",
    };
  const p = e.data;
  const leitura = p.website
    ? await lerWebsite(p.website, deps.fetch)
    : { paginas: [], falhas: [] };

  let erroAnterior: string | undefined;
  for (let tentativa = 1; tentativa <= 2; tentativa += 1) {
    let bruto: unknown;
    try {
      bruto = await deps.motor({
        tarefa: "proposta_ia",
        prompt: promptProposta(p, leitura.paginas, erroAnterior),
        schema: SCHEMA_PROPOSTA,
      });
    } catch (err) {
      const codigo = err instanceof ErroMotor ? err.codigo : "indisponivel";
      // JSON partido ou cortado: vale uma segunda tentativa, com aviso ao motor.
      if (codigo === "resposta_invalida" && tentativa < 2) {
        erroAnterior = "a resposta anterior não era JSON válido; devolve só o objecto JSON, completo e mais conciso";
        log.warn("propostas.ia", { outcome: "retry", reason: codigo, tentativa });
        continue;
      }
      log.warn("propostas.ia", {
        outcome: "failed",
        reason: codigo,
        tentativa,
      });
      return {
        ok: false,
        erro:
          MENSAGEM[codigo] +
          (err instanceof ErroMotor && err.status
            ? ` (HTTP ${err.status})`
            : ""),
      };
    }
    const r = respostaSchema.safeParse(bruto);
    if (r.success) {
      try {
        const feito = montar(
          r.data,
          p,
          leitura.paginas,
          leitura.falhas,
          deps.hoje,
        );
        log.info("propostas.ia", {
          outcome: "accepted",
          tentativa,
          paginas: leitura.paginas.length,
        });
        return { ok: true, ...feito };
      } catch {
        erroAnterior = "textos fora dos limites";
        continue;
      }
    }
    erroAnterior = r.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    log.warn("propostas.ia", {
      outcome: "retry",
      reason: "esquema",
      tentativa,
    });
  }
  return {
    ok: false,
    erro: "O motor respondeu duas vezes fora do formato esperado. Tente de novo.",
  };
}

/**
 * API da NVIDIA (build.nvidia.com), no formato da OpenAI. Só parâmetros
 * padrão (nem todos os modelos aceitam extras); o esquema vai no pedido de
 * sistema e a resposta é validada daqui. Erros viram códigos, nunca o corpo.
 */
const TENTATIVAS_503 = 4;

export function criarMotorNvidia(o: {
  chave: string;
  modelo: string;
  baseUrl: string;
  fetch?: typeof fetch;
  tempoMs?: number;
  /** API da Moonshot: sem temperature (o kimi-k2.x recusa-a), sem raciocínio e com JSON forçado. */
  kimi?: boolean;
  /** Só para testes: não esperar de verdade entre tentativas. */
  dormir?: (ms: number) => Promise<void>;
}): ChamarMotor {
  const f = o.fetch ?? fetch;
  const dormir =
    o.dormir ?? ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)));
  return async ({ prompt, schema }) => {
    const prazo = AbortSignal.timeout(o.tempoMs ?? 200_000);
    let r: Response;
    // A fila da NVIDIA recusa com 503 («Overloaded») quando está cheia: espera-se e tenta-se de novo.
    for (let n = 1; ; n += 1) {
      try {
        r = await f(`${o.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${o.chave}`,
            accept: "application/json",
          },
          body: JSON.stringify({
            model: o.modelo,
            messages: [
              {
                role: "system",
                content:
                  "Responde só com um objecto JSON válido, sem texto à volta nem blocos de código, que cumpra este JSON Schema:\n" +
                  JSON.stringify(schema),
              },
              { role: "user", content: prompt },
            ],
            ...(o.kimi ? { thinking: { type: "disabled" }, response_format: { type: "json_object" } } : { temperature: 0.3 }),
            max_tokens: 16_000,
            stream: false,
          // Os modelos de raciocínio da Moonshot aceitam-no (exemplo da NVIDIA); os outros não o recebem.
          ...(o.modelo.startsWith('moonshotai/') ? { reasoning_effort: 'low' } : {}),
          }),
          redirect: "error",
          signal: prazo,
          cache: "no-store",
        });
      } catch (e) {
        const tempo =
          e instanceof Error &&
          (e.name === "TimeoutError" || e.name === "AbortError");
        log.warn("propostas.ia", {
          outcome: "failed",
          reason: tempo ? "timeout" : "rede",
          motor: o.kimi ? "kimi" : "nvidia",
        });
        throw new ErroMotor(tempo ? "timeout" : "indisponivel");
      }
      if (r.status !== 503 || n >= TENTATIVAS_503) break;
      await r.body?.cancel().catch(() => undefined);
      log.warn("propostas.ia", {
        outcome: "retry",
        reason: "http_503",
        motor: o.kimi ? "kimi" : "nvidia",
        tentativa: n,
      });
      await dormir(3_000 * n);
    }
    if (!r.ok) {
      await r.body?.cancel().catch(() => undefined);
      log.warn("propostas.ia", {
        outcome: "failed",
        reason: `http_${r.status}`,
        motor: o.kimi ? "kimi" : "nvidia",
      });
      if (r.status === 401 || r.status === 403) throw new ErroMotor("recusado");
      if (r.status === 402) throw new ErroMotor("sem_saldo");
      if (r.status === 429) throw new ErroMotor("limite");
      throw new ErroMotor("indisponivel", r.status);
    }
    let conteudo: unknown;
    try {
      conteudo = (
        (await r.json()) as { choices?: { message?: { content?: unknown; reasoning_content?: unknown } }[] }
      ).choices?.[0]?.message;
      // Alguns modelos de raciocínio deixam o JSON em reasoning_content.
      const m = conteudo as { content?: unknown; reasoning_content?: unknown } | undefined;
      conteudo = typeof m?.content === "string" && m.content.includes("{") ? m.content : m?.reasoning_content;
    } catch {
      throw new ErroMotor("resposta_invalida");
    }
    if (typeof conteudo !== "string" || !conteudo.trim())
      throw new ErroMotor("resposta_invalida");
    // Alguns modelos escrevem o raciocínio antes do JSON: fica só o objecto.
    const t = conteudo.replace(/<think>[\s\S]*?<\/think>/g, "");
    const i = t.indexOf("{");
    const j = t.lastIndexOf("}");
    if (i < 0 || j <= i) throw new ErroMotor("resposta_invalida");
    const bloco = t.slice(i, j + 1);
    try {
      return lerResposta(bloco);
    } catch {
      // Vírgulas finais antes de } ou ] são o defeito mais comum.
      return lerResposta(bloco.replace(/,\s*([}\]])/g, "$1"));
    }
  };
}
