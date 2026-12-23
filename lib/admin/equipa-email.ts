import 'server-only';
import { PAPEL } from '@/lib/admin/labels';
import { VALIDADE_CONVITE_DIAS } from '@/lib/admin/equipa-gestao';
import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function montarConvite(nome: string, papel: string, ligacao: string) {
  const corpo = `Foi convidado(a) para a área de gestão da AGORAMOZ, com o papel «${PAPEL[papel]?.texto ?? papel}». Abra a ligação e escolha a sua palavra-passe.`;
  const validade = `A ligação é pessoal e vale ${VALIDADE_CONVITE_DIAS} dias. Se expirar, peça um convite novo a quem o convidou.`;
  const ignorar = 'Se não esperava este convite, ignore a mensagem: nada acontece sem a sua confirmação.';
  return {
    assunto: 'Convite para a equipa AGORAMOZ',
    text: `Olá ${nome},\n\n${corpo}\n\n${ligacao}\n\n${validade}\n\n${ignorar}\n`,
    html: `<!doctype html><html lang="pt"><body style="margin:0;background:#f3f3f1;font-family:Inter,Arial,sans-serif;color:#0b0b0c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff">
<tr><td style="background:#0b0b0c;color:#ffffff;padding:24px 32px;font-size:13px;letter-spacing:.16em">AGORAMOZ</td></tr>
<tr><td style="padding:32px;font-size:15px;line-height:1.6">
<p style="margin:0 0 12px">Olá ${escapar(nome)},</p>
<p style="margin:0 0 24px">${escapar(corpo)}</p>
<p style="margin:0 0 24px"><a href="${escapar(ligacao)}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:14px 24px;text-decoration:none;font-weight:600">Aceitar o convite</a></p>
<p style="margin:0 0 8px;font-size:12px;color:#5c5c63;word-break:break-all">${escapar(ligacao)}</p>
<p style="margin:16px 0 0;font-size:12px;color:#5c5c63">${escapar(validade)} ${escapar(ignorar)}</p>
</td></tr></table></td></tr></table></body></html>`,
  };
}

export async function enviarConvite(p: { para: string; nome: string; papel: string; ligacao: string; fetcher?: typeof fetch }): Promise<boolean> {
  const env = serverEnv();
  if (!env.RESEND_API_KEY) {
    log.warn('equipa.convite', { reason: 'sem RESEND_API_KEY', outcome: 'skipped' });
    return false;
  }
  const m = montarConvite(p.nome, p.papel, p.ligacao);
  try {
    const r = await (p.fetcher ?? fetch)('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [p.para], reply_to: env.EMAIL_REPLY_TO, subject: m.assunto, html: m.html, text: m.text }),
      signal: AbortSignal.timeout(15_000),
    });
    // Nunca o endereço nem a ligação nos logs.
    log[r.ok ? 'info' : 'error']('equipa.convite', { status: r.status, outcome: r.ok ? 'sent' : 'failed' });
    return r.ok;
  } catch {
    log.error('equipa.convite', { errorCode: 'erro', outcome: 'failed' });
    return false;
  }
}
