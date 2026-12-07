import { describe, expect, it } from 'vitest';
import { lerCsvOportunidades, oportunidadeNova } from './oportunidades-importar';

describe('oportunidades novas', () => {
  it('aceita rótulos da fase e põe MZN por omissão', () => {
    const r = oportunidadeNova.parse({ fase: 'Diagnóstico', valor: '250 000,50' });
    expect(r.fase).toBe('diagnostico');
    expect(r.valor).toBe(250000.5);
    expect(r.moeda).toBe('MZN');
    expect(oportunidadeNova.parse({}).fase).toBe('novo');
    expect(oportunidadeNova.parse({ fase: 'Descoberta' }).fase).toBe('novo');
  });

  it('recusa perdido, fase desconhecida e acção sem data', () => {
    expect(oportunidadeNova.safeParse({ fase: 'perdido' }).success).toBe(false);
    expect(oportunidadeNova.safeParse({ fase: 'xpto' }).success).toBe(false);
    expect(oportunidadeNova.safeParse({ proxima_accao: 'Ligar' }).success).toBe(false);
  });

  it('lê o CSV', () => {
    const r = lerCsvOportunidades('contacto;organizacao;fase;valor\nAna;Exemplo Lda;Proposta;100\n;;;\nRui;;xpto;\n');
    expect(r.validos).toHaveLength(1);
    expect(r.validos[0].organizacao).toBe('Exemplo Lda');
    expect(r.erros.map((e) => e.linha)).toEqual([3, 4]);
  });
});
