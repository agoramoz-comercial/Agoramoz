import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CATALOGO, ofertaActiva, precoEfectivoCents, precoUsd, produto, valorPaypal } from '@/content/loja/catalogo';
import { expiraEm, hashToken, novoToken, pedidoCompraSchema, tokenComForma } from './compra';
import { basePaypal, conferirCaptura, corpoDaOrdem, criarOrdem, webhookValido } from './paypal';

const ENC = '0b5d0c4e-3b1a-4c1e-9f3a-2d6b8a1c7e90';
const captura = (o: { custom?: string; valor?: string; moeda?: string; status?: string } = {}) => ({
  status: o.status ?? 'COMPLETED',
  purchase_units: [
    {
      payments: {
        captures: [
          { id: 'CAP123456', status: 'COMPLETED', custom_id: o.custom ?? ENC, amount: { currency_code: o.moeda ?? 'USD', value: o.valor ?? '97.00' } },
        ],
      },
    },
  ],
});

describe('catálogo da loja', () => {
  it('ids únicos, preços positivos e inglês em todos os textos', () => {
    expect(new Set(CATALOGO.map((p) => p.id)).size).toBe(CATALOGO.length);
    for (const p of CATALOGO) {
      expect(p.precoCents).toBeGreaterThan(0);
      for (const x of [p.linha, p.resultado, p.descricao, p.garantia, p.entrega, ...p.recebe, ...p.bonus]) expect(x.en && x.pt).toBeTruthy();
      for (const f of p.ficheiros) expect(f).toMatch(/^[a-z0-9-]+\.zip$/);
    }
  });
  it('preços por confirmar mantêm a compra desligada até decisão humana', () => {
    expect(CATALOGO.every((p) => p.precoConfirmado === false)).toBe(true);
  });
  it('formata valores', () => {
    expect(precoUsd(9700)).toBe('US$ 97');
    expect(precoUsd(124750)).toBe('US$ 1 247,50');
    expect(valorPaypal(24700)).toBe('247.00');
  });
});

describe('pedido de compra', () => {
  const base = { produtoId: 'wie-x', nome: 'Ana', email: 'Ana@Exemplo.co.mz ', aceito: true };
  it('aceita e normaliza o e-mail', () => {
    const r = pedidoCompraSchema.parse(base);
    expect(r.email).toBe('ana@exemplo.co.mz');
  });
  it('recusa sem termos, com armadilha preenchida ou com preço injectado a ser ignorado', () => {
    expect(pedidoCompraSchema.safeParse({ ...base, aceito: false }).success).toBe(false);
    expect(pedidoCompraSchema.safeParse({ ...base, fax: 'x' }).success).toBe(false);
    expect('precoCents' in pedidoCompraSchema.parse({ ...base, precoCents: 1 })).toBe(false);
  });
});

describe('token de download', () => {
  it('256 bits, hash sha-256 e validade de 7 dias', () => {
    const { token, hash } = novoToken();
    expect(tokenComForma(token)).toBe(true);
    expect(hash).toBe(hashToken(token));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(expiraEm(new Date('2026-01-01T00:00:00Z')).toISOString()).toBe('2026-01-08T00:00:00.000Z');
    expect(tokenComForma('../../etc')).toBe(false);
  });
});

describe('PayPal', () => {
  it('sandbox por omissão de ambiente', () => {
    expect(basePaypal('sandbox')).toContain('sandbox');
    expect(basePaypal('live')).toBe('https://api-m.paypal.com');
  });
  it('a ordem usa o preço do catálogo e a encomenda como custom_id', () => {
    const c = corpoDaOrdem(produto('diagnostico-completo')!, ENC, 'https://agoramoz.com/api/loja/confirmar', 'https://agoramoz.com/loja', 'pt');
    expect(c.purchase_units[0]!.amount).toEqual({ currency_code: 'USD', value: '297.00' });
    expect(c.purchase_units[0]!.custom_id).toBe(ENC);
  });
  it('conferirCaptura aceita só o pagamento exacto da encomenda', () => {
    const esperado = { encomendaId: ENC, valorCents: 9700, moeda: 'USD' };
    expect(conferirCaptura(captura(), esperado)).toEqual({ ok: true, captureId: 'CAP123456' });
    expect(conferirCaptura(captura({ valor: '1.00' }), esperado)).toEqual({ ok: false, motivo: 'valor' });
    expect(conferirCaptura(captura({ moeda: 'EUR' }), esperado)).toEqual({ ok: false, motivo: 'moeda' });
    expect(conferirCaptura(captura({ custom: 'outra' }), esperado)).toEqual({ ok: false, motivo: 'encomenda' });
    expect(conferirCaptura(captura({ status: 'PENDING' }), esperado)).toEqual({ ok: false, motivo: 'estado' });
    expect(conferirCaptura(null, esperado).ok).toBe(false);
  });
  it('criarOrdem devolve a ligação de aprovação e manda idempotência', async () => {
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'tok' });
      expect((init?.headers as Record<string, string>)['paypal-request-id']).toBe(`criar-${ENC}`);
      return Response.json({ id: 'ORDER123', links: [{ rel: 'payer-action', href: 'https://www.sandbox.paypal.com/checkoutnow?token=ORDER123' }] });
    });
    const r = await criarOrdem(
      { ambiente: 'sandbox', clientId: 'id-de-teste', segredo: 'segredo-de-teste', fetcher: fetcher as unknown as typeof fetch },
      produto('diagnostico-90-dias')!,
      ENC,
      'https://a/v',
      'https://a/c',
      'pt',
    );
    expect(r).toEqual({ id: 'ORDER123', aprovar: 'https://www.sandbox.paypal.com/checkoutnow?token=ORDER123' });
  });
  it('webhook sem cabeçalhos de assinatura é recusado sem chamar o PayPal', async () => {
    const fetcher = vi.fn();
    const ok = await webhookValido(
      { ambiente: 'sandbox', clientId: 'id-de-teste', segredo: 'segredo-de-teste', fetcher: fetcher as unknown as typeof fetch },
      'WH-1',
      new Headers(),
      {},
    );
    expect(ok).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('migração 0041', () => {
  const sql = readFileSync('supabase/migrations/0041_loja.sql', 'utf-8');
  it('RLS ligado, sem acesso anónimo e funções fechadas ao público', () => {
    expect(sql).toContain('alter table public.loja_encomendas enable row level security');
    expect(sql).toContain('revoke all on public.loja_encomendas from anon, authenticated');
    expect(sql).toMatch(/revoke all on function public\.registar_compra_loja\(uuid, text, text, timestamptz\) from public, anon, authenticated/);
    expect(sql).toMatch(/revoke all on function public\.usar_token_loja\(text, integer\) from public, anon, authenticated/);
  });
  it('registo idempotente: encomenda já paga não cria segunda oportunidade', () => {
    const corpo = sql.slice(sql.indexOf('function public.registar_compra_loja'));
    expect(corpo.indexOf("if v_enc.estado = 'paga'")).toBeLessThan(corpo.indexOf('insert into public.deals'));
    expect(corpo).toContain('for update');
    expect(corpo).toContain("'ganho'");
  });
});

describe('gestão da loja no admin (0042)', async () => {
  const { lerPrecoUsd, extensaoPermitida, caminhoDoFicheiro } = await import('./admin-regras');
  const { readFileSync } = await import('node:fs');

  it('lê preços em USD e recusa valores estranhos', () => {
    expect(lerPrecoUsd('97')).toBe(9700);
    expect(lerPrecoUsd('97,50')).toBe(9750);
    expect(lerPrecoUsd('US$ 1247')).toBe(124700);
    expect(lerPrecoUsd('0.5')).toBeNull();
    expect(lerPrecoUsd('-10')).toBeNull();
    expect(lerPrecoUsd('abc')).toBeNull();
    expect(lerPrecoUsd('97.123')).toBeNull();
  });

  it('só aceita formatos de entrega e mantém o ficheiro na pasta do produto', () => {
    expect(extensaoPermitida('codeforge.zip')).toBe(true);
    expect(extensaoPermitida('guia.PDF')).toBe(true);
    expect(extensaoPermitida('virus.exe')).toBe(false);
    const c = caminhoDoFicheiro('wie-x', '../../etc/passwd é.zip', 1);
    expect(c.startsWith('wie-x/1-')).toBe(true);
    expect(c.slice('wie-x/'.length)).not.toContain('/');
    expect(c).not.toContain('..');
  });

  it('a migração 0042 fecha a tabela e cria o bucket privado', () => {
    const sql = readFileSync('supabase/migrations/0042_loja_produtos.sql', 'utf8');
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(/revoke all on public\.loja_produtos from anon, authenticated/);
    expect(sql).toMatch(/'skills-entrega', 'skills-entrega', false/);
  });
});

describe('skills desligadas da venda', () => {
  it('só os diagnósticos estão no catálogo; as skills continuam definidas mas inactivas', async () => {
    const { TODOS_PRODUTOS } = await import('@/content/loja/catalogo');
    expect(CATALOGO.map((p) => p.id)).toEqual(['diagnostico-express', 'diagnostico-completo', 'diagnostico-90-dias']);
    expect(produto('codeforge-3000')).toBeUndefined();
    expect(TODOS_PRODUTOS.filter((p) => p.activo === false)).toHaveLength(5);
  });
  it('o diagnóstico traz o gratuito como bónus, garantia e urgência', () => {
    const d = produto('diagnostico-completo')!;
    expect(d.tipo).toBe('servico');
    expect(d.bonus[0]!.pt).toMatch(/gratuito/);
    expect(d.urgencia).toBeDefined();
  });
});

describe('Diagnóstico Express: oferta de US$ 1 com preço normal verdadeiro', () => {
  const e = () => produto('diagnostico-express')!;
  it('custa US$ 1 até ao fim do prazo e o preço normal é US$ 99', () => {
    expect(e().precoCents).toBe(100);
    expect(e().precoNormalCents).toBe(9900);
    expect(precoEfectivoCents(e(), new Date('2027-01-31T21:00:00Z'))).toBe(100);
  });
  it('depois do prazo cobra o preço normal sozinho', () => {
    expect(ofertaActiva(e(), new Date('2027-01-31T22:00:01Z'))).toBe(false);
    expect(precoEfectivoCents(e(), new Date('2027-02-01T10:00:00Z'))).toBe(9900);
  });
  it('produtos sem oferta não mudam', () => {
    expect(precoEfectivoCents(produto('diagnostico-completo')!, new Date('2030-01-01'))).toBe(29700);
  });
});

describe('pagamento por cartão', () => {
  it('«cartao» abre o PayPal como convidado; «paypal» abre o login', () => {
    const p = produto('diagnostico-express')!;
    const cartao = corpoDaOrdem(p, ENC, 'https://a/v', 'https://a/c', 'pt', 'cartao');
    expect(cartao.payment_source.paypal.experience_context.landing_page).toBe('GUEST_CHECKOUT');
    expect(cartao.purchase_units[0]!.amount.value).toBe('1.00');
    expect(corpoDaOrdem(p, ENC, 'https://a/v', 'https://a/c', 'pt').payment_source.paypal.experience_context.landing_page).toBe('LOGIN');
  });
  it('o pedido aceita o método e recusa outros', () => {
    const base = { produtoId: 'diagnostico-express', nome: 'Ana Teste', email: 'ana@exemplo.co.mz', aceito: true };
    expect(pedidoCompraSchema.parse(base).metodo).toBe('paypal');
    expect(pedidoCompraSchema.parse({ ...base, metodo: 'cartao' }).metodo).toBe('cartao');
    expect(pedidoCompraSchema.safeParse({ ...base, metodo: 'bitcoin' }).success).toBe(false);
  });
});
