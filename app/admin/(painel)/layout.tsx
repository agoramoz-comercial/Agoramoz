import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { CascaAdmin } from '@/components/admin/CascaAdmin';
import { INICIO, rotaPermitida } from '@/lib/auth/ambito';
import { modulosDaSessao } from '@/lib/auth/modulos';
import { requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';

/**
 * Casca dos ecrãs autenticados.
 *
 * O grupo `(painel)` existe para que `/admin/entrar` fique de fora: se a
 * entrada estivesse dentro deste layout, o guarda de sessão redirecionava para
 * a entrada, que voltava a correr o guarda, indefinidamente.
 *
 * `requireStaff()` aqui é a segunda das três camadas — o middleware já recusou
 * quem não tem sessão, e cada escrita volta a verificar o papel na base. Três,
 * porque cada uma falha de maneira diferente: o middleware não conhece perfis,
 * este layout não protege uma Server Action invocada directamente, e a base
 * não sabe o que mostrar.
 */

/** No telemóvel, o teclado encolhe a área visível em vez de tapar a paleta. */
export const viewport = { interactiveWidget: 'resizes-content' as const };

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const sessao = await requireStaff();
  // ACESSO-01: colaboradores comerciais só entram em CRM, propostas e reuniões.
  const caminho = (await headers()).get('x-admin-caminho') ?? '';
  if (caminho && !rotaPermitida(sessao.papel, caminho)) redirect(INICIO);
  const modulos = await modulosDaSessao();
  return (
    <CascaAdmin
      sessao={{ nome: sessao.nome, email: sessao.email, papel: sessao.papel }}
      inqueritos={serverEnv().SURVEYS === 'on'}
      news={serverEnv().NEWS_BLOG === 'on'}
      energia={modulos.includes('energia')}
      direcao={modulos.includes('direcao')}
    >
      {children}
    </CascaAdmin>
  );
}
