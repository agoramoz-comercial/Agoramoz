import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, Check, CreditCard, Lock, ShieldCheck, Sparkles, Timer, Wallet } from 'lucide-react';
import { ofertaActiva, precoUsd, type Produto } from '@/content/loja/catalogo';
import type { Texto } from '@/content/types';
import { caminhoPagos } from '@/lib/loja/rotas';
import { ligacao } from '@/lib/i18n/rotas';
import { t } from '@/lib/i18n/texto';
import { Fundo } from './Fundo';

type Idioma = 'pt' | 'en';

const X = {
  etiqueta: { pt: 'Diagnósticos pagos', en: 'Paid diagnoses' },
  titulo: {
    pt: 'Comece por US$ 1. Suba só quando fizer sentido.',
    en: 'Start at US$ 1. Step up only when it makes sense.',
  },
  lead: {
    pt: 'Todos os níveis seguem o mesmo método ZABATAINA. O que paga num nível desconta no seguinte, por isso nunca paga duas vezes pela mesma resposta.',
    en: 'Every level follows the same ZABATAINA method. What you pay at one level is credited to the next, so you never pay twice for the same answer.',
  },
  tituloGeral: {
    pt: 'Escolha o diagnóstico que faz sentido agora.',
    en: 'Choose the diagnosis that makes sense now.',
  },
  leadGeral: {
    pt: 'O método ZABATAINA aplicado à sua empresa. O que paga num nível desconta no seguinte, por isso nunca paga duas vezes pela mesma resposta.',
    en: 'The ZABATAINA method applied to your business. What you pay at one level is credited to the next, so you never pay twice for the same answer.',
  },
  outros: { pt: 'Outros serviços', en: 'Other services' },
  passo: { pt: 'Nível', en: 'Level' },
  recomendado: { pt: 'Comece aqui', en: 'Start here' },
  ate: { pt: 'Oferta de lançamento até', en: 'Launch offer until' },
  faltam: { pt: 'Faltam {n} dias', en: '{n} days left' },
  ultimo: { pt: 'Último dia', en: 'Last day' },
  depois: { pt: 'Depois: {p}', en: 'Afterwards: {p}' },
  escolher: { pt: 'Escolher', en: 'Choose' },
  ver: { pt: 'Ver tudo o que recebe', en: 'See everything included' },
  porEmpresa: { pt: '/ empresa', en: '/ company' },
  pagamentoTitulo: { pt: 'Pague como preferir', en: 'Pay the way you prefer' },
  cartao: {
    pt: 'Cartão de crédito ou débito, sem conta PayPal',
    en: 'Credit or debit card, no PayPal account',
  },
  paypal: {
    pt: 'Conta PayPal (saldo ou cartão guardado)',
    en: 'PayPal account (balance or saved card)',
  },
  seguro: {
    pt: 'Processado pelo PayPal. Nunca vemos os dados do seu cartão.',
    en: 'Processed by PayPal. We never see your card details.',
  },
  garantiaTitulo: {
    pt: 'Garantia em todos os níveis',
    en: 'Guarantee at every level',
  },
  garantia: {
    pt: 'Se o resultado prometido não aparecer, devolvemos o valor. As condições exactas estão em cada nível.',
    en: 'If the promised result does not show up, we refund you. The exact conditions are on each level.',
  },
  comparar: { pt: 'Compare os níveis', en: 'Compare the levels' },
  gratis: {
    pt: 'Ainda não respondeu ao diagnóstico online gratuito?',
    en: 'Have not answered the free online diagnosis yet?',
  },
  gratisCta: { pt: 'Responder agora (grátis)', en: 'Answer now (free)' },
  erro: {
    pt: 'O pagamento não foi concluído. Pode tentar outra vez.',
    en: 'The payment was not completed. You can try again.',
  },
} satisfies Record<string, Texto>;

const LINHAS: readonly {
  t: Texto;
  n: readonly [boolean | string, boolean | string, boolean | string];
}[] = [
  {
    t: {
      pt: 'Leitura do diagnóstico online',
      en: 'Reading of the online diagnosis',
    },
    n: [true, true, true],
  },
  {
    t: { pt: 'Chamada com a equipa', en: 'Call with the team' },
    n: ['30 min', '90 min', '90 min + 3 × 60 min'],
  },
  {
    t: {
      pt: 'Análise das 8 áreas ZABATAINA',
      en: 'Analysis of the 8 ZABATAINA areas',
    },
    n: [false, true, true],
  },
  {
    t: {
      pt: 'Relatório executivo A4 com fontes',
      en: 'A4 executive report with sources',
    },
    n: [false, true, true],
  },
  { t: { pt: 'Plano de 90 dias', en: '90-day plan' }, n: [false, true, true] },
  {
    t: { pt: 'Acompanhamento da execução', en: 'Execution follow-up' },
    n: [false, false, true],
  },
  {
    t: {
      pt: 'Valor desconta no nível seguinte',
      en: 'Fee credited to the next level',
    },
    n: [true, true, '—'],
  },
];

const ORDEM: readonly string[] = ['diagnostico-express', 'diagnostico-completo', 'diagnostico-90-dias'];

const fmt = (s: string, k: string, v: string) => s.replace(`{${k}}`, v);

function diasAte(fim: string): number {
  return Math.max(0, Math.ceil((Date.parse(`${fim}T23:59:59+02:00`) - Date.now()) / 86_400_000));
}

function dataLonga(iso: string, idioma: Idioma): string {
  return new Date(`${iso}T12:00:00+02:00`).toLocaleDateString(idioma === 'en' ? 'en-GB' : 'pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
}

function Celula({ v }: { v: boolean | string }) {
  if (v === true) return <Check className="mx-auto size-4 text-[#00BE64]" aria-label="✓" />;
  if (v === false) return <span className="text-white/30">—</span>;
  return <span className="text-sm">{v}</span>;
}

/** A escada dos diagnósticos pagos: âncora verdadeira, três níveis e pagamento por cartão ou PayPal. */
export function DiagnosticosPagos({ idioma, produtos, aviso, trilho }: { idioma: Idioma; produtos: readonly Produto[]; aviso?: boolean; trilho: ReactNode }) {
  // `coluna` é a posição do nível na tabela comparativa: retirar um nível não pode trocar as colunas dos outros.
  const niveis = ORDEM.flatMap((id, coluna) => {
    const p = produtos.find((x) => x.id === id);
    return p ? [{ p, coluna }] : [];
  });
  const outros = produtos.filter((p) => !ORDEM.includes(p.id));
  const completa = niveis.length === ORDEM.length;
  // O título só promete US$ 1 enquanto for esse o preço que se cobra.
  const porUmDolar = completa && niveis[0]!.p.precoCents === 100;
  return (
    <div className="relative isolate min-h-screen px-4 pb-24 pt-28 text-white sm:px-6">
      <Fundo />
      <div className="mx-auto max-w-6xl [&_*]:!text-white/80">{trilho}</div>

      <header className="mx-auto max-w-6xl">
        <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.16em] backdrop-blur">
          <Sparkles className="size-3.5 text-[#FFD21F]" aria-hidden /> {t(X.etiqueta, idioma)}
        </p>
        <h1 className="mt-6 max-w-[20ch] text-4xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">
          {t(porUmDolar ? X.titulo : X.tituloGeral, idioma)}
        </h1>
        <p className="mt-5 max-w-[60ch] text-lg text-white/80">{t(completa ? X.lead : X.leadGeral, idioma)}</p>
        {aviso && (
          <p role="alert" className="mt-6 max-w-xl rounded-xl border border-[#ffb4a3]/50 bg-black/40 px-4 py-3 text-sm">
            {t(X.erro, idioma)}
          </p>
        )}
      </header>

      <ol className="mx-auto mt-12 grid max-w-6xl gap-5 lg:grid-cols-3">
        {niveis.map(({ p }, i) => {
          const destaque = i === 0;
          const ancora = ofertaActiva(p) && p.precoNormalCents ? p.precoNormalCents : null;
          const dias = ancora && p.ofertaAte ? diasAte(p.ofertaAte) : null;
          return (
            <li
              key={p.id}
              className={`relative flex flex-col rounded-[28px] border p-6 backdrop-blur-2xl sm:p-7 ${
                destaque
                  ? 'border-[#FFD21F] bg-[linear-gradient(160deg,rgba(255,210,31,0.22),rgba(20,20,22,0.75)_45%)] shadow-[0_30px_80px_-30px_rgba(255,210,31,0.55)]'
                  : 'border-white/20 bg-[rgba(20,20,22,0.55)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-[0.16em] text-white/60">
                  {t(X.passo, idioma)} {String(i + 1).padStart(2, '0')}
                </span>
                {destaque && <span className="rounded-full bg-[#FFD21F] px-3 py-1 text-xs font-bold text-[#0b0b0c]">{t(X.recomendado, idioma)}</span>}
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight">{p.nome}</h2>
              <p className="mt-1 text-sm text-white/70">{t(p.linha, idioma)}</p>

              <div className="mt-6">
                {ancora && (
                  <p className="flex flex-wrap items-center gap-2 text-sm text-white/70">
                    {t({ pt: 'Preço normal', en: 'Normal price' }, idioma)} <s>{precoUsd(ancora)}</s>
                    <span className="rounded-full bg-[#FF3300] px-2 py-0.5 text-xs font-bold text-white">
                      −{Math.round((1 - p.precoCents / ancora) * 100)}%
                    </span>
                  </p>
                )}
                <p className="mt-1 flex items-baseline gap-2">
                  <span className={`font-semibold tracking-tight ${destaque ? 'text-6xl text-[#FFD21F]' : 'text-4xl'}`}>{precoUsd(p.precoCents)}</span>
                  <span className="text-sm text-white/60">{t(X.porEmpresa, idioma)}</span>
                </p>
                {ancora && p.ofertaAte && (
                  <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-black/40 px-3 py-2 text-xs">
                    <Timer className="size-4 text-[#FFD21F]" aria-hidden />
                    <span>
                      {t(X.ate, idioma)} {dataLonga(p.ofertaAte, idioma)} ·{' '}
                      <b>{dias === 0 ? t(X.ultimo, idioma) : fmt(t(X.faltam, idioma), 'n', String(dias))}</b>
                      <span className="block text-white/60">{fmt(t(X.depois, idioma), 'p', precoUsd(ancora))}</span>
                    </span>
                  </p>
                )}
              </div>

              <p className="mt-5 text-sm leading-relaxed text-white/85">{t(p.resultado, idioma)}</p>
              <ul className="mt-5 grid gap-2 text-sm">
                {p.recebe.slice(0, 4).map((r) => (
                  <li key={r.pt} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#00BE64]" aria-hidden /> {t(r, idioma)}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-7">
                <Link
                  href={caminhoPagos(idioma, p.id)}
                  className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 font-semibold transition ${
                    destaque ? 'bg-[#FFD21F] text-[#0b0b0c] hover:bg-[#ffdb4d]' : 'bg-white/15 hover:bg-white/25'
                  }`}
                >
                  {t(X.escolher, idioma)} · {precoUsd(p.precoCents)} <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link href={caminhoPagos(idioma, p.id)} className="mt-3 block text-center text-xs text-white/60 underline underline-offset-4">
                  {t(X.ver, idioma)}
                </Link>
              </div>
            </li>
          );
        })}
      </ol>

      {outros.length > 0 && (
        <section className="mx-auto mt-10 max-w-6xl" aria-labelledby="h-outros">
          <h2 id="h-outros" className="text-2xl font-semibold tracking-tight">
            {t(X.outros, idioma)}
          </h2>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {outros.map((p) => (
              <li key={p.id} className="flex flex-col rounded-[28px] border border-white/20 bg-[rgba(20,20,22,0.55)] p-6 backdrop-blur-2xl">
                <h3 className="text-xl font-semibold tracking-tight">{p.nome}</h3>
                <p className="mt-1 text-sm text-white/70">{t(p.linha, idioma)}</p>
                <p className="mt-4 text-3xl font-semibold tracking-tight">{precoUsd(p.precoCents)}</p>
                <p className="mt-4 text-sm leading-relaxed text-white/85">{t(p.resultado, idioma)}</p>
                <div className="mt-auto pt-6">
                  <Link
                    href={caminhoPagos(idioma, p.id)}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 font-semibold transition hover:bg-white/25"
                  >
                    {t(X.ver, idioma)} <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto mt-10 grid max-w-6xl gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="rounded-[28px] border border-white/20 bg-[rgba(20,20,22,0.6)] p-6 backdrop-blur-2xl">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Lock className="size-4 text-[#FFD21F]" aria-hidden /> {t(X.pagamentoTitulo, idioma)}
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            <li className="rounded-2xl border border-white/15 bg-white/5 p-4">
              <CreditCard className="size-5" aria-hidden />
              <p className="mt-2 text-sm font-medium">{t(X.cartao, idioma)}</p>
              <p className="mt-2 flex gap-1.5" aria-label="Visa, Mastercard, American Express">
                {['VISA', 'Mastercard', 'AMEX'].map((b) => (
                  <span key={b} className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#0b0b0c]">
                    {b}
                  </span>
                ))}
              </p>
            </li>
            <li className="rounded-2xl border border-white/15 bg-white/5 p-4">
              <Wallet className="size-5" aria-hidden />
              <p className="mt-2 text-sm font-medium">{t(X.paypal, idioma)}</p>
              <p className="mt-2 text-xs font-bold italic tracking-tight text-[#9cc3ff]">PayPal</p>
            </li>
          </ul>
          <p className="mt-4 text-xs text-white/60">{t(X.seguro, idioma)}</p>
        </div>
        <div className="rounded-[28px] border border-[#00BE64]/50 bg-[rgba(0,190,100,0.12)] p-6 backdrop-blur-2xl">
          <ShieldCheck className="size-7 text-[#00BE64]" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold">{t(X.garantiaTitulo, idioma)}</h2>
          <p className="mt-2 text-sm text-white/85">{t(X.garantia, idioma)}</p>
        </div>
      </section>

      {niveis.length > 1 && (
        <section className="mx-auto mt-10 max-w-6xl overflow-x-auto rounded-[28px] border border-white/20 bg-[rgba(20,20,22,0.6)] p-6 backdrop-blur-2xl">
          <h2 className="text-lg font-semibold">{t(X.comparar, idioma)}</h2>
          <table className="mt-4 w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/15 text-white/70">
                <th className="py-3 pr-4 font-medium" />
                {niveis.map(({ p }) => (
                  <th key={p.id} className="px-3 py-3 text-center font-medium">
                    {p.nome}
                    <span className="block text-xs text-white/60">{precoUsd(p.precoCents)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LINHAS.map((l) => (
                <tr key={l.t.pt} className="border-b border-white/10 last:border-0">
                  <th scope="row" className="py-3 pr-4 font-normal text-white/85">
                    {t(l.t, idioma)}
                  </th>
                  {niveis.map(({ p, coluna }) => (
                    <td key={p.id} className="px-3 py-3 text-center">
                      <Celula v={l.n[coluna]!} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center justify-between gap-4 rounded-[28px] border border-white/20 bg-white/10 p-6 backdrop-blur-2xl">
        <p className="font-medium">{t(X.gratis, idioma)}</p>
        <Link
          href={ligacao('/diagnostico', idioma).href}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 font-semibold text-[#0b0b0c]"
        >
          {t(X.gratisCta, idioma)} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
