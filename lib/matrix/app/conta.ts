'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { SITE } from '@/content/site';
import { dbAdmin } from '@/lib/db/client';
import { hashForStorage } from '@/lib/diagnostic/normalize';
import { createMemoryRateLimiter, sourceFromHeaders, type RateLimiter } from '@/lib/http/rate-limit';
import { log } from '@/lib/log/logger';
import { enviarEmailConta } from './email';
import { clienteMatrix, contasLigadas, idiomaDoVisitante, pessoaActual } from './supabase';
import {
  campos,
  esquemaCriarConta,
  esquemaEmail,
  esquemaEntrar,
  esquemaNovaPalavraPasse,
  esquemaToken,
} from './validacao';

/**
 * MATRIX-16 — Contas públicas do Made In Mindset.
 *
 * Regras de segurança:
 * - A resposta a «criar conta» e «recuperar» é SEMPRE a mesma, exista ou não a
 *   conta: nada revela quem está registado.
 * - Toda a conta criada aqui leva `app_metadata.publico = true` (só a chave de
 *   serviço escreve `app_metadata`). O middleware devolve 404 em /admin a estas
 *   contas, e só elas podem ser recuperadas ou apagadas a partir daqui: uma
 *   conta da equipa nunca passa por este caminho.
 * - Limites por origem e por e-mail (em memória, por instância: atrasa, não
 *   impede; o limite duro é o do Supabase Auth).
 */

const BASE = '/matrix';
let porOrigem: RateLimiter | null = null;
let porConta: RateLimiter | null = null;
function limites() {
  porOrigem ??= createMemoryRateLimiter({ max: 20, windowMs: 10 * 60_000 });
  porConta ??= createMemoryRateLimiter({ max: 5, windowMs: 10 * 60_000 });
  return { origem: porOrigem, conta: porConta };
}

async function travar(email: string, destinoErro: string): Promise<void> {
  const h = await headers();
  const origem = await hashForStorage(sourceFromHeaders(h));
  const conta = await hashForStorage(email);
  const l = limites();
  if (!l.origem.check(origem).allowed || !l.conta.check(conta).allowed) {
    log.warn('matrix.limite', { outcome: 'rejected', entityType: 'origem', entityId: origem.slice(0, 16) });
    redirect(`${destinoErro}?erro=tentativas`);
  }
}

function exigirLigado(): void {
  if (!contasLigadas()) redirect(BASE);
}

const ligacao = (caminho: string, token: string) => `${SITE.url}${caminho}?token_hash=${encodeURIComponent(token)}`;

export async function criarConta(fd: FormData): Promise<void> {
  exigirLigado();
  const r = esquemaCriarConta.safeParse(campos(fd));
  if (!r.success) redirect(`${BASE}/criar-conta?erro=dados`);
  const d = r.data;
  await travar(d.email, `${BASE}/criar-conta`);

  const admin = dbAdmin();
  if (!admin) redirect(`${BASE}/criar-conta?erro=sistema`);

  const { data, error } = await admin.auth.admin.generateLink({
    type: 'signup',
    email: d.email,
    password: d.password,
    options: { data: { nome: d.nome, pais: d.pais, idioma: d.idioma, fuso: d.fuso, termos_em: new Date().toISOString() } },
  });

  if (error || !data.user || !data.properties?.hashed_token) {
    // E-mail já registado (ou outra recusa do Auth): mesma resposta que o sucesso.
    log.info('matrix.conta_criar', { outcome: 'rejected', errorCode: error?.code ?? 'sem-dados' });
    redirect(`${BASE}/entrar?aviso=verifique`);
  }

  const { error: erroMarca } = await admin.auth.admin.updateUserById(data.user.id, {
    app_metadata: { publico: true, produto: 'matrix' },
  });
  if (erroMarca) {
    // Sem a marca, a conta não pode existir: apaga-se e pede-se de novo.
    await admin.auth.admin.deleteUser(data.user.id);
    log.error('matrix.conta_criar', { outcome: 'failed', errorCode: erroMarca.code ?? 'marca' });
    redirect(`${BASE}/criar-conta?erro=sistema`);
  }

  const enviado = await enviarEmailConta({
    tipo: 'confirmar',
    idioma: d.idioma,
    para: d.email,
    nome: d.nome,
    ligacao: ligacao(`${BASE}/confirmar`, data.properties.hashed_token),
  });
  if (!enviado) {
    // Sem e-mail a conta ficaria presa por confirmar: apaga-se para se poder tentar de novo.
    await admin.auth.admin.deleteUser(data.user.id);
    redirect(`${BASE}/criar-conta?erro=envio`);
  }
  log.info('matrix.conta_criar', { outcome: 'accepted', entityType: 'conta', entityId: data.user.id });
  redirect(`${BASE}/entrar?aviso=verifique`);
}

export async function confirmarEmail(fd: FormData): Promise<void> {
  exigirLigado();
  const r = esquemaToken.safeParse(campos(fd));
  if (!r.success) redirect(`${BASE}/entrar?erro=link`);
  const supabase = await clienteMatrix();
  const { error } = await supabase.auth.verifyOtp({ token_hash: r.data.token_hash, type: 'email' });
  if (error) redirect(`${BASE}/entrar?erro=link`);
  redirect(`${BASE}/app`);
}

export async function entrar(fd: FormData): Promise<void> {
  exigirLigado();
  const r = esquemaEntrar.safeParse(campos(fd));
  if (!r.success) redirect(`${BASE}/entrar?erro=credenciais`);
  await travar(r.data.email, `${BASE}/entrar`);
  const supabase = await clienteMatrix();
  const { error } = await supabase.auth.signInWithPassword(r.data);
  if (error) {
    log.info('matrix.entrar', { outcome: 'rejected', errorCode: error.code ?? 'credenciais' });
    redirect(`${BASE}/entrar?erro=credenciais`);
  }
  redirect(`${BASE}/app`);
}

export async function sair(): Promise<void> {
  const supabase = await clienteMatrix();
  await supabase.auth.signOut();
  redirect(BASE);
}

export async function pedirRecuperacao(fd: FormData): Promise<void> {
  exigirLigado();
  const r = esquemaEmail.safeParse(campos(fd));
  if (!r.success) redirect(`${BASE}/recuperar?erro=dados`);
  await travar(r.data.email, `${BASE}/recuperar`);
  const admin = dbAdmin();
  if (!admin) redirect(`${BASE}/recuperar?erro=sistema`);

  const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email: r.data.email });
  const publico = data?.user?.app_metadata?.publico === true;
  if (!error && publico && data.properties?.hashed_token) {
    const p = (data.user.user_metadata ?? {}) as Record<string, unknown>;
    await enviarEmailConta({
      tipo: 'recuperar',
      idioma: p.idioma === 'en' ? 'en' : await idiomaDoVisitante(),
      para: r.data.email,
      nome: typeof p.nome === 'string' ? p.nome : '',
      ligacao: ligacao(`${BASE}/nova-palavra-passe`, data.properties.hashed_token),
    });
  }
  // Exista ou não, seja ou não pública: a mesma resposta.
  redirect(`${BASE}/recuperar?aviso=enviado`);
}

export async function definirPalavraPasse(fd: FormData): Promise<void> {
  exigirLigado();
  const r = esquemaNovaPalavraPasse.safeParse(campos(fd));
  const token = encodeURIComponent(String(fd.get('token_hash') ?? ''));
  if (!r.success) redirect(`${BASE}/nova-palavra-passe?token_hash=${token}&erro=dados`);
  const supabase = await clienteMatrix();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: r.data.token_hash, type: 'recovery' });
  if (error || !data.user) redirect(`${BASE}/recuperar?erro=link`);
  if (data.user.app_metadata?.publico !== true) {
    await supabase.auth.signOut();
    redirect(`${BASE}/recuperar?erro=link`);
  }
  const { error: erroTroca } = await supabase.auth.updateUser({ password: r.data.password });
  if (erroTroca) redirect(`${BASE}/recuperar?erro=sistema`);
  redirect(`${BASE}/app`);
}

export async function apagarConta(fd: FormData): Promise<void> {
  const actual = await pessoaActual();
  if (!actual) redirect(`${BASE}/entrar`);
  const confirmacao = String(fd.get('confirmacao') ?? '').trim().toUpperCase();
  if (confirmacao !== 'APAGAR' && confirmacao !== 'DELETE') redirect(`${BASE}/app?erro=confirmacao#conta`);

  const { data } = await actual.supabase.auth.getUser();
  // Só contas criadas aqui. Uma conta da equipa nunca se apaga a partir do site.
  if (data.user?.app_metadata?.publico !== true) redirect(`${BASE}/app?erro=sistema#conta`);
  const admin = dbAdmin();
  if (!admin) redirect(`${BASE}/app?erro=sistema#conta`);
  const { error } = await admin.auth.admin.deleteUser(actual.pessoa.id);
  if (error) {
    log.error('matrix.conta_apagar', { outcome: 'failed', errorCode: error.code ?? 'erro' });
    redirect(`${BASE}/app?erro=sistema#conta`);
  }
  await actual.supabase.auth.signOut();
  log.info('matrix.conta_apagar', { outcome: 'accepted', entityType: 'conta', entityId: actual.pessoa.id });
  redirect(`${BASE}/entrar?aviso=apagada`);
}
