import { describe, expect, it } from 'vitest';
import { CATALOGO } from '@/content/loja/catalogo';
import { accoesProduto } from '@/lib/admin/loja-gestao';
import { enderecoDoProduto, esquemaConteudo, lerFormulario, valoresDoProduto } from './conteudo';
import { juntarCatalogo, type LinhaLoja } from './produtos';

const form = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};
const BASE = {
  nome: 'Oficina de teste',
  tipo: 'servico',
  cor: 'azul',
  linha_pt: 'Linha',
  resultado_pt: 'Resultado',
  descricao_pt: 'Descrição',
  garantia_pt: 'Garantia',
  entrega_pt: 'Entrega',
  requisitos_pt: 'Requisitos',
  recebe_pt: '- Um\n• Dois\n\n',
};
const conteudo = (() => {
  const r = lerFormulario(form(BASE));
  if (!r.ok) throw new Error(r.erro);
  return r.conteudo;
})();
const linha = (l: Partial<LinhaLoja> & { produto_id: string }): LinhaLoja => ({
  preco_cents: 5000,
  preco_confirmado: true,
  ficheiros: [],
  updated_at: '2026-12-22T00:00:00Z',
  ...l,
});

describe('textos de um produto', () => {
  it('sem inglês mostra o português; as listas perdem marcas e linhas vazias', () => {
    expect(conteudo.linha).toEqual({ pt: 'Linha', en: 'Linha' });
    expect(conteudo.recebe).toEqual([{ pt: 'Um', en: 'Um' }, { pt: 'Dois', en: 'Dois' }]);
    expect(conteudo.urgencia).toBeUndefined();
  });
  it.each([
    [{ nome: 'A' }, /nome/],
    [{ linha_pt: '' }, /Subtítulo/],
    [{ recebe_pt: '' }, /pelo menos um ponto/],
    [{ recebe_en: 'One' }, /mesmo número de linhas/],
    [{ urgencia_en: 'Soon' }, /falta em português/],
    [{ descricao_pt: 'x'.repeat(1501) }, /1500/],
    [{ tipo: 'outro' }, /Reveja/],
  ])('recusa %o', (muda, erro) => {
    const r = lerFormulario(form({ ...BASE, ...(muda as Record<string, string>) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toMatch(erro);
  });
  it('abrir e guardar um produto do catálogo sem mexer não muda nenhum texto', () => {
    for (const p of CATALOGO) {
      const r = lerFormulario(form(valoresDoProduto(p)));
      expect(r.ok, p.id).toBe(true);
      if (r.ok) expect(p).toMatchObject(JSON.parse(JSON.stringify(r.conteudo)));
    }
  });
  it('o endereço vem do nome e nunca ocupa a página de agradecimento', () => {
    expect(enderecoDoProduto('Oficina de IA para Direcções!')).toBe('oficina-de-ia-para-direccoes');
    expect(enderecoDoProduto('Obrigado')).toBeNull();
    expect(enderecoDoProduto('***')).toBeNull();
    expect(enderecoDoProduto('a'.repeat(59) + ' b c')).toMatch(/^[a-z0-9-]{3,60}$/);
  });
});

describe('catálogo + base', () => {
  it('junta os criados, aplica textos e marca os retirados', () => {
    const l = juntarCatalogo([
      linha({ produto_id: 'oficina', conteudo, criado: true, retirado_em: '2026-12-22T00:00:00Z' }),
      linha({ produto_id: 'diagnostico-completo', conteudo: { ...conteudo, tipo: 'skill' } }),
    ]);
    expect(l.map((p) => p.id)).toEqual([...CATALOGO.map((p) => p.id), 'oficina']);
    expect(l.at(-1)).toMatchObject({ criado: true, retirado: true, nome: 'Oficina de teste', precoCents: 5000 });
    // O tipo de um produto do catálogo (e a sua entrega) não muda pela base.
    expect(l.find((p) => p.id === 'diagnostico-completo')).toMatchObject({ nome: 'Oficina de teste', tipo: 'servico', retirado: false });
  });
  it('editar o Express não lhe tira a oferta com prazo', () => {
    const l = [linha({ produto_id: 'diagnostico-express', preco_cents: 100, conteudo })];
    const preco = (d: string) => juntarCatalogo(l, new Date(d)).find((p) => p.id === 'diagnostico-express')!.precoCents;
    expect([preco('2027-01-31T12:00:00Z'), preco('2027-02-01T12:00:00Z')]).toEqual([100, 9900]);
  });
  it('textos estragados na base: o catálogo vale o do código e o criado não aparece', () => {
    const l = juntarCatalogo([linha({ produto_id: 'mau', conteudo: { nome: 'X' }, criado: true }), linha({ produto_id: 'diagnostico-completo', conteudo: { nome: 'X' } })]);
    expect(l.map((p) => p.nome)).toEqual(CATALOGO.map((p) => p.nome));
  });
  it('linhas antigas de produtos desligados não os trazem de volta', () => {
    expect(juntarCatalogo([linha({ produto_id: 'codeforge-3000' })])).toHaveLength(CATALOGO.length);
  });
  it('o esquema aceita o que o formulário produz', () => {
    expect(esquemaConteudo.safeParse(conteudo).success).toBe(true);
  });
});

describe('acções por papel', () => {
  const p = { retirado: false, criado: true };
  it('só o admin elimina, e só o que foi criado no painel e não vendeu', () => {
    expect(accoesProduto(p, 'admin', false)).toEqual(['retirar', 'eliminar']);
    expect(accoesProduto(p, 'admin', true)).toEqual(['retirar']);
    expect(accoesProduto({ ...p, criado: false }, 'admin', false)).toEqual(['retirar']);
    expect(accoesProduto({ ...p, retirado: true }, 'comercial', false)).toEqual(['repor']);
    expect(accoesProduto(p, 'leitura', false)).toEqual([]);
  });
});
