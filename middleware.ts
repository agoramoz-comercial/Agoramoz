import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { INICIO, rotaPermitida } from '@/lib/auth/ambito';
import { trocaObrigatoria } from '@/lib/auth/palavra-passe';
import { COOKIE_AUTO, COOKIE_IDIOMA, decidirIdioma } from '@/lib/i18n/escolha-idioma';

/**
 * Guarda da área administrativa.
 *
 * Ponto único: nenhuma página administrativa pode ser publicada sem passar por
 * aqui. As páginas voltam a verificar a sessão, e a base volta a verificar o
 * papel em cada escrita — três camadas, porque cada uma falha de maneira
 * diferente.
 *
 * ## Porque é que `/admin/entrar` deixou de devolver 404
 *
 * Este ficheiro devolvia 404 em todo o `/admin`, com o argumento de que um 401
 * confirma que existe ali uma área reservada. Era correcto enquanto não havia
 * nada para proteger — não havia sequer porta. A partir do momento em que
 * existe autenticação, alguma página tem de responder a quem tem direito a
 * entrar.
 *
 * O que substitui a obscuridade: limite de tentativas por origem e por conta,
 * erro único que não distingue conta inexistente de palavra-passe errada,
 * `X-Robots-Tag: noindex` já configurado em `next.config.ts`, e auditoria de
 * cada entrada. Tudo o resto de `/admin` continua a devolver 404 sem sessão —
 * um visitante sem credenciais não descobre que ecrãs existem.
 *
 * Nas páginas públicas, o middleware só escolhe o idioma (IDIOMA-AUTO-03):
 * lê cabeçalhos do pedido e redirige ou deixa passar. Não toca no Supabase
 * nem nas páginas, que continuam pré-geradas (confirmado no `next build`).
 */

const ENTRADA = '/admin/entrar';
const CONTA = '/admin/conta';
const CONVITE = '/admin/convite';

function naoExiste(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = '/nao-encontrado';
  return NextResponse.rewrite(url, { status: 404 });
}

const UM_ANO = 60 * 60 * 24 * 365;

function interno(request: NextRequest): boolean {
  const h = request.headers;
  const destino = h.get('sec-fetch-dest');
  return (
    h.has('rsc') ||
    h.has('next-router-prefetch') ||
    h.has('next-router-segment-prefetch') ||
    h.has('next-router-state-tree') ||
    h.get('purpose') === 'prefetch' ||
    h.get('sec-purpose')?.includes('prefetch') === true ||
    (destino !== null && destino !== 'document')
  );
}

/**
 * IDIOMA-AUTO-03 — Idioma automático nas páginas públicas (lib/i18n/escolha-idioma.ts).
 * Só lê cabeçalhos e cookies do pedido: as páginas continuam estáticas.
 */
function idiomaAutomatico(request: NextRequest): NextResponse {
  const d = decidirIdioma({
    caminho: request.nextUrl.pathname,
    metodo: request.method,
    escolha: request.cookies.get(COOKIE_IDIOMA)?.value ?? null,
    lang: request.nextUrl.searchParams.get('lang'),
    acceptLanguage: request.headers.get('accept-language'),
    pais: request.headers.get('x-vercel-ip-country'),
    userAgent: request.headers.get('user-agent'),
    // Só a carga de uma página inteira decide. Pedidos internos do Next (RSC, pré-carregamento)
    // e outros destinos ficam de fora: guardados em cache, levariam a pessoa de volta ao idioma errado.
    prefetch: interno(request),
  });
  let resposta: NextResponse;
  if (d.accao === 'redirigir') {
    const url = request.nextUrl.clone();
    url.pathname = d.destino;
    url.searchParams.delete('lang');
    resposta = NextResponse.redirect(url, 307);
    // Marca a troca automática para a página inglesa oferecer «Ver em português».
    if (d.automatico) resposta.cookies.set(COOKIE_AUTO, '1', { path: '/', maxAge: 60 * 60, sameSite: 'lax' });
  } else resposta = NextResponse.next();
  if (d.gravar) resposta.cookies.set(COOKIE_IDIOMA, d.gravar, { path: '/', maxAge: UM_ANO, sameSite: 'lax' });
  resposta.headers.set('Vary', 'Accept-Language, Cookie');
  return resposta;
}

/**
 * MATRIX-15 — Painel do Made In Mindset. Renova o token da sessão (os Server
 * Components não podem escrever cookies) e manda para a entrada quem não tem
 * sessão. Contas desligadas: segue, e a página mostra «em breve».
 */
async function sessaoMatrix(request: NextRequest): Promise<NextResponse> {
  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_ANON_KEY;
  if (process.env.MATRIX_CONTAS !== 'on' || !url || !chave) return NextResponse.next();
  let resposta = NextResponse.next({ request });
  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of lista) resposta.cookies.set(name, value, options);
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const destino = request.nextUrl.clone();
    destino.pathname = '/matrix/entrar';
    destino.search = '';
    return NextResponse.redirect(destino);
  }
  resposta.headers.set('Cache-Control', 'private, no-store');
  return resposta;
}

export async function middleware(request: NextRequest) {
  const caminho = request.nextUrl.pathname;
  if (caminho === '/matrix/app' || caminho.startsWith('/matrix/app/')) return sessaoMatrix(request);
  if (!caminho.startsWith('/admin')) return idiomaAutomatico(request);
  // Lido directamente, e não por `serverEnv()`: o middleware corre no runtime
  // Edge, onde importar a validação inteira arrastaria o Zod para um sítio que
  // corre em cada pedido a `/admin`.
  const ligado = process.env.ADMIN === 'on';
  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_ANON_KEY;

  // Sem configuração, a área administrativa não existe — exactamente como
  // antes de haver autenticação.
  if (!ligado || !url || !chave) return naoExiste(request);

  // `NextResponse.next()` aqui e não no fim: é neste objeto que o Supabase
  // escreve os cookies renovados, e tem de ser o mesmo que se devolve.
  // O caminho, para o layout aplicar o âmbito do papel (lib/auth/ambito.ts).
  request.headers.set('x-admin-caminho', request.nextUrl.pathname);
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          resposta.cookies.set(name, value, options);
        }
      },
    },
  });

  /**
   * `getUser()` e não `getSession()`. O primeiro valida o token contra o
   * servidor de autenticação; o segundo devolve o que estiver no cookie, que é
   * o que o atacante controla. Esta chamada é também o que renova o token.
   */
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // EQUIPA-02: quem foi convidado ainda não tem sessão. A página só mostra o
  // formulário com um código válido, e é ele que decide, não a sessão.
  if (request.nextUrl.pathname === CONVITE) {
    resposta.headers.set('Cache-Control', 'private, no-store');
    return resposta;
  }

  const naEntrada = request.nextUrl.pathname === ENTRADA;

  if (!user) return naEntrada ? resposta : naoExiste(request);

  // MATRIX-15: contas públicas do Made In Mindset não vêem que /admin existe.
  // A marca está em `app_metadata`, que só a chave de serviço escreve.
  if (user.app_metadata?.publico === true) return naoExiste(request);

  // Já autenticado a bater na porta: segue para dentro. Quem perdeu o acesso com
  // a sessão aberta fica na entrada: mandá-lo para dentro, de onde as páginas o
  // devolvem à entrada, era um ciclo sem fim.
  if (naEntrada) {
    const { data: perfil } = await supabase.from('profiles').select('active').eq('id', user.id).maybeSingle();
    if (perfil?.active !== true) return resposta;
    const destino = request.nextUrl.clone();
    destino.pathname = '/admin';
    destino.search = '';
    return NextResponse.redirect(destino);
  }

  // Conta criada com palavra-passe provisória: nada abre antes de a trocar.
  // A marca vive em `app_metadata`, que só a chave de serviço escreve, e vem
  // no `user` que `getUser()` acabou de validar — sem consulta extra.
  if (trocaObrigatoria(user.app_metadata) && request.nextUrl.pathname !== CONTA) {
    const destino = request.nextUrl.clone();
    destino.pathname = CONTA;
    destino.search = '';
    const redireccao = NextResponse.redirect(destino);
    for (const c of resposta.cookies.getAll()) redireccao.cookies.set(c);
    return redireccao;
  }

  // ACESSO-01: colaboradores comerciais só entram em CRM, propostas e
  // reuniões. Aqui, e não só no layout: o layout não volta a correr quando se
  // navega entre páginas do painel.
  if (!rotaPermitida('comercial', request.nextUrl.pathname)) {
    const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (perfil?.role === 'comercial') {
      const destino = request.nextUrl.clone();
      destino.pathname = INICIO;
      destino.search = '';
      const redireccao = NextResponse.redirect(destino);
      for (const c of resposta.cookies.getAll()) redireccao.cookies.set(c);
      return redireccao;
    }
  }

  return resposta;
}

export const config = {
  // Admin (guarda) e páginas públicas (idioma). Fora: API, ficheiros do Next e ficheiros com extensão.
  matcher: ['/admin', '/admin/:path*', '/((?!api|_next|admin|monitoring|.*\\..*).*)'],
};
