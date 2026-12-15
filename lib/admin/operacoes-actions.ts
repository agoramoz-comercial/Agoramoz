'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { currentSession, podeEscrever } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { createMemoryRateLimiter } from '@/lib/http/rate-limit';
import { SEM_RESERVADAS, slugDe } from '@/lib/inqueritos/construtor';
import { importadorKimiDoAmbiente, importarTexto } from '@/lib/inqueritos/importar/servidor';
import { specInicial } from '@/lib/inqueritos/spec';
import { log } from '@/lib/log/logger';
import { agentePorId } from './agentes';
import { perguntarMotor } from './agentes-motor';
import { executar, voltarCom } from './executar';
import { pedidoFormulario } from './operacoes';

/**
 * OPS-FORM-01 — «Orquestrador, desenha um formulário estratégico.»
 * 1) O AG-01 (Master Orchestrator) escreve o questionário em texto, a partir
 *    do objectivo de decisão, do público e do tamanho pedidos.
 * 2) O importador dos Inquéritos (o mesmo do «Colar e transformar») passa o
 *    texto a perguntas estruturadas e validadas.
 * 3) Fica um RASCUNHO em Inquéritos: nada é publicado nem enviado. Uma pessoa
 *    revê no construtor e decide publicar.
 */

const limite = createMemoryRateLimiter({ max: 6, windowMs: 600_000, maxKeys: 1_000 });
const DESTINO = '/admin/operacoes';

const entrada = z.object({
  objectivo: z.string().trim().min(10).max(600),
  publico: z.string().trim().min(3).max(300),
  contexto: z.string().trim().max(1500).default(''),
  perguntas: z.coerce.number().int().min(5).max(30).default(12),
  idioma: z.enum(['pt', 'en']).default('pt'),
});

export async function orquestrarFormulario(form: FormData): Promise<void> {
  const env = serverEnv();
  if (env.SURVEYS !== 'on') voltarCom(DESTINO, 'Os Inquéritos estão desligados (SURVEYS=on).');
  const sessao = await currentSession();
  if (!sessao || !podeEscrever(sessao.papel)) voltarCom(DESTINO, 'Não tem permissão para esta acção.');
  const e = entrada.safeParse(Object.fromEntries(form));
  if (!e.success) voltarCom(DESTINO, 'Escreva o objectivo (pelo menos 10 caracteres) e o público.');
  if (!limite.check(sessao.userId).allowed) voltarCom(DESTINO, 'Limite de 6 formulários em 10 minutos. Aguarde um pouco.');

  const orquestrador = agentePorId('AG-01')!;
  const p = pedidoFormulario(e.data);
  const inicio = Date.now();
  const r = await perguntarMotor(orquestrador, p.contexto, p.pergunta);
  if (!r.ok) voltarCom(DESTINO, r.erro);

  const kimi = importadorKimiDoAmbiente(env);
  const imp = await importarTexto(
    { texto: r.resposta, motor: kimi ? 'kimi' : 'local', modo: 'substituir', base: specInicial(e.data.idioma), reservadas: SEM_RESERVADAS },
    { kimi },
  );
  log.info('operacoes.formulario', {
    outcome: imp.ok ? 'ok' : 'rejected',
    motor: r.motor,
    perguntas: imp.ok ? imp.resumo.perguntas : 0,
    durationMs: Date.now() - inicio,
  });
  if (!imp.ok) voltarCom(DESTINO, 'O agente respondeu, mas o texto não deu um inquérito válido. Tente reformular o objectivo.');

  const nome = `Formulário estratégico — ${e.data.objectivo.slice(0, 120)}`;
  const id = await executar('criar_inquerito', { p_slug: slugDe(nome, randomBytes(3).toString('hex')), p_nome: nome, p_spec: imp.spec }, DESTINO);
  if (typeof id !== 'string') voltarCom(DESTINO, 'Não foi possível criar o rascunho.');
  revalidatePath('/admin/inqueritos');
  redirect(`/admin/inqueritos/${id}?ok=criado&passo=perguntas`);
}
