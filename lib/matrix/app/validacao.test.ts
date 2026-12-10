import { describe, expect, it } from 'vitest';
import {
  esquemaPerfil,
  diaNoFuso,
  diaPermitido,
  esquemaCriarConta,
  esquemaHabito,
  esquemaObjetivo,
  esquemaTarefa,
  somarDias,
  ultimosSeteDias,
} from './validacao';

const conta = { nome: 'Ana', email: ' Ana@Exemplo.com ', password: 'umapalavralonga', pais: 'MZ', idioma: 'pt', termos: 'on' };

describe('MATRIX-12 validação', () => {
  it('cria conta com e-mail normalizado e fuso de reserva', () => {
    const r = esquemaCriarConta.parse({ ...conta, fuso: 'Not/AZone' });
    expect(r.email).toBe('ana@exemplo.com');
    expect(r.fuso).toBe('Africa/Maputo');
    expect(esquemaCriarConta.parse({ ...conta, fuso: 'Europe/Lisbon' }).fuso).toBe('Europe/Lisbon');
  });

  it('recusa conta sem termos, palavra-passe curta ou país fora da lista', () => {
    expect(esquemaCriarConta.safeParse({ ...conta, termos: undefined }).success).toBe(false);
    expect(esquemaCriarConta.safeParse({ ...conta, password: 'curta' }).success).toBe(false);
    expect(esquemaCriarConta.safeParse({ ...conta, pais: 'XX' }).success).toBe(false);
    expect(esquemaCriarConta.safeParse({ ...conta, email: 'não é email' }).success).toBe(false);
  });

  it('objetivo: campos vazios passam a null e a data é validada', () => {
    const r = esquemaObjetivo.parse({ titulo: ' Poupar ', categoria: 'financas', criterio: '', prioridade: '1', data_alvo: '' });
    expect(r).toEqual({ titulo: 'Poupar', categoria: 'financas', criterio: null, prioridade: 1, data_alvo: null });
    expect(esquemaObjetivo.safeParse({ titulo: 'x', categoria: 'financas', prioridade: '1', data_alvo: '2026-02-31x' }).success).toBe(false);
    expect(esquemaObjetivo.safeParse({ titulo: 'x', categoria: 'inventada', prioridade: '1' }).success).toBe(false);
    expect(esquemaObjetivo.safeParse({ titulo: 'x', categoria: 'outro', prioridade: '4' }).success).toBe(false);
  });

  it('tarefa e hábito: objetivo opcional tem de ser um uuid', () => {
    expect(esquemaTarefa.parse({ titulo: 'Ler', data: '2026-12-10', objetivo_id: '' }).objetivo_id).toBeNull();
    expect(esquemaTarefa.safeParse({ titulo: 'Ler', objetivo_id: "1' or 1=1" }).success).toBe(false);
    expect(esquemaHabito.parse({ nome: 'Ler', vezes_semana: '5' }).vezes_semana).toBe(5);
    expect(esquemaHabito.safeParse({ nome: 'Ler', vezes_semana: '8' }).success).toBe(false);
  });

  it('o dia depende do fuso da pessoa', () => {
    const instante = new Date('2026-12-09T23:30:00Z');
    expect(diaNoFuso(instante, 'Africa/Maputo')).toBe('2026-12-10');
    expect(diaNoFuso(instante, 'America/New_York')).toBe('2026-12-09');
  });

  it('últimos sete dias atravessam o fim do mês e só esses aceitam registo', () => {
    expect(ultimosSeteDias('2026-03-02')).toEqual([
      '2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02',
    ]);
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(diaPermitido('2026-03-02', '2026-03-02')).toBe(true);
    expect(diaPermitido('2026-03-03', '2026-03-02')).toBe(false);
    expect(diaPermitido('2026-02-23', '2026-03-02')).toBe(false);
  });
});

describe('esquemaPerfil (MATRIX-65)', () => {
  it('aceita nome, idioma e fuso válidos', () => {
    expect(esquemaPerfil.safeParse({ nome: ' Ana ', idioma: 'en', fuso: 'Europe/Lisbon' })).toMatchObject({ success: true, data: { nome: 'Ana' } });
  });
  it('recusa fuso inventado, idioma fora da lista e nome vazio', () => {
    expect(esquemaPerfil.safeParse({ nome: 'Ana', idioma: 'pt', fuso: 'Marte/Base' }).success).toBe(false);
    expect(esquemaPerfil.safeParse({ nome: 'Ana', idioma: 'fr', fuso: 'Africa/Maputo' }).success).toBe(false);
    expect(esquemaPerfil.safeParse({ nome: '  ', idioma: 'pt', fuso: 'Africa/Maputo' }).success).toBe(false);
  });
});
