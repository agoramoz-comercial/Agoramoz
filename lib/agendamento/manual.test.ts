import { describe, expect, it } from 'vitest';
import { deMaputo, paraMaputo, reuniaoNova } from './manual';

describe('agenda manual', () => {
  it('converte a hora de Maputo e volta', () => {
    expect(deMaputo('2026-12-08T10:30')).toBe('2026-12-08T08:30:00.000Z');
    expect(paraMaputo('2026-12-08T08:30:00.000Z')).toBe('2026-12-08T10:30');
    expect(deMaputo('08/12/2026')).toBeNull();
  });

  it('valida a reunião', () => {
    const r = reuniaoNova.parse({ titulo: 'Diagnóstico', inicio: '2026-12-08T10:00', fim: '2026-12-08T11:00' });
    expect(r.estado).toBe('marcada');
    expect(reuniaoNova.safeParse({ titulo: 'X', inicio: '2026-12-08T10:00', fim: '2026-12-08T09:00' }).success).toBe(false);
    expect(reuniaoNova.safeParse({ titulo: '', inicio: '2026-12-08T10:00' }).success).toBe(false);
  });
});
