import { describe, expect, it } from 'vitest';
import { esquemaCodigo, esquemaEspiritual, lerHorarios } from './vida-validacao';

describe('MATRIX-50 vida', () => {
  it('horários: aceita, ordena, tira repetidos; recusa inválidos e mais de 8', () => {
    expect(lerHorarios('21:30, 6:00 06:00')).toEqual(['06:00', '21:30']);
    expect(lerHorarios('')).toEqual([]);
    expect(lerHorarios('25:00')).toBeNull();
    expect(lerHorarios('06h00')).toBeNull();
    expect(lerHorarios(Array.from({ length: 9 }, (_, i) => `0${i}:00`).join(','))).toBeNull();
  });
  it('tradição opcional da lista', () => {
    expect(esquemaEspiritual.parse({ tradicao: '', horarios: '', plano_leitura: '' })).toEqual({ tradicao: null, horarios: [], plano_leitura: null });
    expect(esquemaEspiritual.safeParse({ tradicao: 'seita', horarios: '' }).success).toBe(false);
  });
  it('código de convite: 12 hexadecimais, maiúsculas', () => {
    expect(esquemaCodigo.parse({ codigo: ' a1b2c3d4e5f6 ' }).codigo).toBe('A1B2C3D4E5F6');
    expect(esquemaCodigo.safeParse({ codigo: "x' or 1=1" }).success).toBe(false);
  });
});
