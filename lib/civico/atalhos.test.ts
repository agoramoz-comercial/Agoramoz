import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CIVICO } from '@/content/civico';
import { ATALHOS } from '@/components/civico/Consulta';

describe('atalhos do ecrã de entrada do Cívico', () => {
  it('são perguntas dos temas com lei no corpus (trabalho, família)', () => {
    expect(ATALHOS).toHaveLength(3);
    const permitidas = CIVICO.temas.filter((t) => t.id === 'trabalho' || t.id === 'familia').flatMap((t) => t.perguntas);
    for (const q of ATALHOS) expect(permitidas).toContain(q);
    expect(existsSync('content/civico/corpus/trabalho.json')).toBe(true);
    expect(existsSync('content/civico/corpus/familia.json')).toBe(true);
  });
});
