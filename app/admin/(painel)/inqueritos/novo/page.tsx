import { notFound } from 'next/navigation';
import { AdminHeading } from '@/components/admin/primitives';
import { Button } from '@/components/ui/Button';
import { criarInquerito } from '@/lib/admin/actions';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';

export const metadata = { title: 'Novo inquérito' };

const campo =
  'mt-1.5 w-full min-h-11 rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm';

export default async function NovoInqueritoPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  if (serverEnv().SURVEYS !== 'on') notFound();
  await requireRole(['admin', 'comercial']);
  const { erro } = await searchParams;
  const sb = await createSessionClient();
  const { data: existentes } = await sb
    .from('questionnaires')
    .select('id, name')
    .eq('kind', 'survey')
    .order('updated_at', { ascending: false })
    .limit(100);
  const origens = (existentes ?? []) as { id: string; name: string }[];

  return (
    <>
      <AdminHeading
        titulo="Novo inquérito"
        descricao="Escolha como começar. Nada fica visível fora da equipa até publicar e criar um link."
      />

      {erro ? (
        <p
          role="alert"
          className="mb-6 border border-[color:var(--color-signal-600)] px-4 py-3 text-sm text-[color:var(--color-signal-700)]"
        >
          {erro}
        </p>
      ) : null}

      <form action={criarInquerito} className="max-w-xl space-y-5">
        <div>
          <label htmlFor="nome" className="block text-sm font-medium">
            Nome interno
          </label>
          <p id="nome-ajuda" className="mt-1 text-xs text-[color:var(--muted)]">
            Só a equipa vê. Quem responde vê o título das boas-vindas, que se escreve a seguir.
          </p>
          <input
            id="nome"
            name="nome"
            required
            maxLength={160}
            aria-describedby="nome-ajuda"
            className={campo}
          />
        </div>
        <div>
          <label htmlFor="idioma" className="block text-sm font-medium">
            Idioma de quem responde
          </label>
          <select id="idioma" name="idioma" defaultValue="pt" className={campo}>
            <option value="pt">Português</option>
            <option value="en">Inglês</option>
          </select>
        </div>
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Como quer começar?</legend>
          {[
            { v: 'branco', t: 'Em branco', d: 'Uma pergunta de exemplo para editar.' },
            { v: 'colar', t: 'Colar e transformar', d: 'Cole um questionário (Word, e-mail, texto) e a IA estrutura as perguntas.' },
            { v: 'duplicar', t: 'Duplicar um inquérito', d: 'Copia as perguntas de outro inquérito; links e respostas não são copiados.' },
          ].map((o) => (
            <label key={o.v} className="flex gap-3 rounded-[18px] border border-[color:var(--border)] p-4 has-[:checked]:border-[#e9a35c]">
              <input type="radio" name="inicio" value={o.v} defaultChecked={o.v === 'branco'} className="mt-1" />
              <span>
                <span className="block text-sm font-medium">{o.t}</span>
                <span className="block text-xs text-[color:var(--muted)]">{o.d}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {origens.length ? (
          <div>
            <label htmlFor="origem" className="block text-sm font-medium">
              Inquérito a duplicar <span className="font-normal text-[color:var(--muted)]">(só com «Duplicar»)</span>
            </label>
            <select id="origem" name="origem" defaultValue="" className={campo}>
              <option value="">—</option>
              {origens.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </div>
        ) : null}
        <Button type="submit" size="sm">
          Criar e editar
        </Button>
      </form>
    </>
  );
}
