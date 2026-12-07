import { describe, expect, it } from 'vitest';
import { lerCsvContactos } from './contactos-importar';

describe('importar contactos de CSV', () => {
  it('lê CSV com ; e cabeçalhos em português, com aspas', () => {
    const r = lerCsvContactos('﻿Nome;E-mail;Telemóvel;Cargo\n"Cossa, Ana";ANA@Empresa.co.mz;+258 84 123 4567;Directora\n');
    expect(r.erros).toEqual([]);
    expect(r.validos).toEqual([{ nome: 'Cossa, Ana', email: 'ana@empresa.co.mz', telefone: '+258 84 123 4567', cargo: 'Directora' }]);
  });

  it('lê CSV com , e cabeçalhos em inglês; aponta erros por linha', () => {
    const r = lerCsvContactos('name,email,phone\nJoão,jt@x.mz,\n,sem@nome.mz,\nMaria,nao-e-email,\nJoão 2,JT@x.mz,');
    expect(r.validos).toEqual([{ nome: 'João', email: 'jt@x.mz', telefone: undefined, cargo: undefined }]);
    expect(r.erros).toEqual([
      { linha: 3, motivo: 'falta o nome' },
      { linha: 4, motivo: 'e-mail inválido' },
      { linha: 5, motivo: 'e-mail repetido no ficheiro' },
    ]);
  });

  it('recusa um ficheiro sem as colunas nome e email', () => {
    expect(lerCsvContactos('a,b\n1,2').semCabecalho).toBe(true);
  });
});
