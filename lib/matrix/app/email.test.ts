import { describe, expect, it } from 'vitest';
import { montarEmail } from './email';

describe('MATRIX-14 e-mails das contas', () => {
  it('escapa o nome e a ligação, e leva a ligação no texto simples', () => {
    const m = montarEmail('confirmar', 'pt', '<script>x</script>', 'https://agoramoz.com/matrix/confirmar?token_hash=abc&tipo=signup');
    expect(m.html).not.toContain('<script>x');
    expect(m.html).toContain('&lt;script&gt;');
    expect(m.html).toContain('token_hash=abc&amp;tipo=signup');
    expect(m.text).toContain('https://agoramoz.com/matrix/confirmar?token_hash=abc&tipo=signup');
    expect(m.assunto).toBe('Confirme a sua conta Made In Mindset');
  });

  it('tem versão inglesa para recuperar', () => {
    const m = montarEmail('recuperar', 'en', 'Ana', 'https://x/y');
    expect(m.assunto).toBe('Set a new password');
    expect(m.text).toContain('Hello Ana,');
  });
});
