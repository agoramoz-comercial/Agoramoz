import { describe, expect, it, vi } from 'vitest';
import { cancelarMarcacao, listarMarcacoes, reagendarMarcacao, VERSAO_ACCAO, VERSAO_LISTAR } from './cal-api';

const chave = 'cal_' + 'x'.repeat(24);
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });

describe('API v2 do Cal.com', () => {
  it('lista com a versão e a chave certas e ignora marcações malformadas', async () => {
    const f = vi.fn(async () =>
      json({ data: [{ uid: 'a1', title: 'Conversa', start: '2026-12-01T10:00:00Z', end: '2026-12-01T10:30:00Z', status: 'accepted' }, { nada: 1 }] }),
    );
    const r = await listarMarcacoes({ chave, fetch: f as unknown as typeof fetch }, 'upcoming');
    expect(r.ok && r.marcacoes.map((m) => m.uid)).toEqual(['a1']);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.cal.com/v2/bookings?status=upcoming&limit=50');
    expect((init.headers as Record<string, string>)['cal-api-version']).toBe(VERSAO_LISTAR);
    expect((init.headers as Record<string, string>).authorization).toBe(`Bearer ${chave}`);
  });

  it('sem chave não chama nada; 401, 404 e 429 viram códigos', async () => {
    const f = vi.fn();
    expect(await listarMarcacoes({ fetch: f as unknown as typeof fetch }, 'upcoming')).toEqual({ ok: false, erro: 'sem_chave' });
    expect(f).not.toHaveBeenCalled();
    for (const [s, e] of [[401, 'recusado'], [404, 'nao_encontrado'], [429, 'limite'], [500, 'indisponivel']] as const) {
      const g = (async () => new Response('', { status: s })) as unknown as typeof fetch;
      expect(await cancelarMarcacao({ chave, fetch: g }, 'a1', 'x')).toEqual({ ok: false, erro: e });
    }
  });

  it('cancelar e reagendar mandam o motivo, o início em ISO e recusam uids estranhos', async () => {
    const f = vi.fn(async () => json({ status: 'success' }));
    const op = { chave, fetch: f as unknown as typeof fetch };
    expect(await cancelarMarcacao(op, 'a1', 'Cliente pediu')).toEqual({ ok: true });
    expect(await reagendarMarcacao(op, 'a1', '2026-12-02T09:00:00Z', 'Conflito')).toEqual({ ok: true });
    const [u1, i1] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(u1).toBe('https://api.cal.com/v2/bookings/a1/cancel');
    expect(JSON.parse(String(i1.body))).toEqual({ cancellationReason: 'Cliente pediu' });
    expect((i1.headers as Record<string, string>)['cal-api-version']).toBe(VERSAO_ACCAO);
    const [, i2] = f.mock.calls[1] as unknown as [string, RequestInit];
    expect(JSON.parse(String(i2.body))).toEqual({ start: '2026-12-02T09:00:00.000Z', reschedulingReason: 'Conflito' });
    expect(await cancelarMarcacao(op, '../x', 'y')).toEqual({ ok: false, erro: 'nao_encontrado' });
  });
});
