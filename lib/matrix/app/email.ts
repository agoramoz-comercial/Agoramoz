import type { Idioma } from '@/content/types';
import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';

/**
 * MATRIX-14 — E-mails das contas (confirmar e recuperar), enviados pela Resend.
 *
 * Porque não o e-mail do Supabase: o projecto não tem SMTP próprio, e o SMTP
 * de origem só entrega à equipa e a 2 mensagens por hora. O link é gerado no
 * servidor (`auth.admin.generateLink`) e aponta para uma página NOSSA que pede
 * um toque antes de gastar o token, para que um antivírus que abre links não
 * consuma a confirmação.
 */

export type TipoEmail = 'confirmar' | 'recuperar';

const TEXTOS = {
  confirmar: {
    pt: {
      assunto: 'Confirme a sua conta Made In Mindset',
      titulo: 'Bem-vindo ao Made In Mindset',
      corpo: 'Para activar a conta, abra o link abaixo e toque em «Activar a conta». O link é válido durante 24 horas.',
      botao: 'Confirmar o e-mail',
      ignorar: 'Se não criou esta conta, ignore esta mensagem: nada acontece sem a confirmação.',
    },
    en: {
      assunto: 'Confirm your Made In Mindset account',
      titulo: 'Welcome to Made In Mindset',
      corpo: 'To activate your account, open the link below and tap "Activate account". The link is valid for 24 hours.',
      botao: 'Confirm email',
      ignorar: 'If you did not create this account, ignore this message: nothing happens without confirmation.',
    },
  },
  recuperar: {
    pt: {
      assunto: 'Defina uma palavra-passe nova',
      titulo: 'Recuperar a palavra-passe',
      corpo: 'Abra o link abaixo para definir uma palavra-passe nova. É válido durante uma hora.',
      botao: 'Definir palavra-passe',
      ignorar: 'Se não pediu isto, ignore esta mensagem: a palavra-passe actual continua a mesma.',
    },
    en: {
      assunto: 'Set a new password',
      titulo: 'Reset your password',
      corpo: 'Open the link below to set a new password. It is valid for one hour.',
      botao: 'Set password',
      ignorar: 'If you did not ask for this, ignore this message: your current password stays the same.',
    },
  },
} as const;

const escapar = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function montarEmail(tipo: TipoEmail, idioma: Idioma, nome: string, ligacao: string) {
  const x = TEXTOS[tipo][idioma];
  const saudacao = idioma === 'en' ? `Hello ${nome},` : `Olá ${nome},`;
  const html = `<!doctype html><html lang="${idioma}"><body style="margin:0;background:#ededeb;font-family:Inter,Arial,sans-serif;color:#0a0a0b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff">
<tr><td style="background:#0a0a0b;color:#ededeb;padding:24px 32px;font-size:13px;letter-spacing:.16em;text-transform:uppercase">Made In Mindset</td></tr>
<tr><td style="padding:32px">
<h1 style="margin:0 0 16px;font-size:24px">${escapar(x.titulo)}</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:1.6">${escapar(saudacao)}</p>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6">${escapar(x.corpo)}</p>
<p style="margin:0 0 24px"><a href="${escapar(ligacao)}" style="display:inline-block;background:#e22a00;color:#ffffff;padding:14px 24px;text-decoration:none;font-weight:600">${escapar(x.botao)}</a></p>
<p style="margin:0 0 8px;font-size:12px;color:#5c5c63;word-break:break-all">${escapar(ligacao)}</p>
<p style="margin:24px 0 0;font-size:12px;color:#5c5c63">${escapar(x.ignorar)}</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${x.titulo}\n\n${saudacao}\n\n${x.corpo}\n\n${ligacao}\n\n${x.ignorar}\n`;
  return { assunto: x.assunto, html, text };
}

export async function enviarEmailConta(p: {
  tipo: TipoEmail;
  idioma: Idioma;
  para: string;
  nome: string;
  ligacao: string;
  fetcher?: typeof fetch;
}): Promise<boolean> {
  const env = serverEnv();
  if (!env.RESEND_API_KEY) {
    log.warn('matrix.email', { reason: 'sem RESEND_API_KEY', outcome: 'skipped', entityType: p.tipo });
    return false;
  }
  const m = montarEmail(p.tipo, p.idioma, p.nome, p.ligacao);
  try {
    const r = await (p.fetcher ?? fetch)('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [p.para],
        reply_to: env.EMAIL_REPLY_TO,
        subject: m.assunto,
        html: m.html,
        text: m.text,
        tags: [{ name: 'tipo', value: `matrix-${p.tipo}` }],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    // Nunca o endereço nem a ligação nos logs.
    log[r.ok ? 'info' : 'error']('matrix.email', { entityType: p.tipo, status: r.status, outcome: r.ok ? 'sent' : 'failed' });
    return r.ok;
  } catch {
    log.error('matrix.email', { entityType: p.tipo, errorCode: 'erro', outcome: 'failed' });
    return false;
  }
}
