import { AdminHeading, DataHora, StateBadge } from '@/components/admin/primitives';
import { SurveyRenderer } from '@/components/inqueritos/SurveyRenderer';
import { Button } from '@/components/ui/Button';
import type { ResultadoAccaoImportar } from '@/lib/admin/importar-inquerito';
import { ESTADO_INQUERITO, type EstadoInquerito } from '@/lib/admin/labels';
import type { Reservadas } from '@/lib/inqueritos/construtor';
import type { SpecInquerito } from '@/lib/inqueritos/spec';
import type { Passo } from '@/lib/admin/inqueritos-lista';
import { Construtor } from './Construtor';
import { PassosInquerito } from './PassosInquerito';
import type { EntradaImportar } from './ImportarTexto';

/**
 * O ecrã de um inquérito: cabeçalho, estado, abrir/fechar e o construtor.
 * Recebe os dados e as acções por propriedade — a página real lê a base e
 * passa as Server Actions; a pré-visualização de QA passa exemplos.
 *
 * Quem tem o papel `leitura` vê a pré-visualização e nenhum controlo: o ecrã
 * decide o que mostrar, as funções da 0013 decidem o que acontece.
 */

const OK: Record<string, string> = {
  criado: 'Inquérito criado. Escreva as perguntas e publique quando estiver pronto.',
  guardado: 'Rascunho guardado. Quem responde só vê as alterações depois de publicar.',
  publicado: 'Publicado. Os links activos passam a mostrar esta versão.',
  link: 'Link criado. Copie-o ou descarregue o código QR na secção «Partilhar».',
  revogado: 'Link revogado: deixa de aceitar respostas.',
  '1': 'Registado.',
};

export interface DadosEditor {
  readonly id: string;
  readonly nome: string;
  readonly estado: EstadoInquerito;
  readonly emVigor: { readonly versao: number; readonly publicadaEm: string } | null;
  readonly temRascunho: boolean;
  /** O rascunho, se houver; senão a versão em vigor. */
  readonly spec: SpecInquerito;
  /** Chaves de versões publicadas: nunca reutilizadas pelo construtor. */
  readonly reservadas?: Reservadas;
}

export function EditorInquerito({
  dados,
  escreve,
  erro,
  ok,
  guardar,
  definirActivo,
  importar,
  iaDisponivel,
  modeloIA,
  children,
  passo,
  revisao,
}: {
  dados: DadosEditor;
  escreve: boolean;
  erro?: string;
  ok?: string;
  guardar: (formData: FormData) => Promise<void>;
  definirActivo: (formData: FormData) => Promise<void>;
  /** «Colar e transformar»: a Server Action real, ou a de QA (só analisador local). */
  importar?: (entrada: EntradaImportar) => Promise<ResultadoAccaoImportar>;
  iaDisponivel?: boolean;
  modeloIA?: string;
  /** O passo 3 (partilha: links e QR). */
  children?: React.ReactNode;
  /** INQ-PASSOS-01: passo visível; omisso = todos, como antes (pré-visualizações antigas). */
  passo?: Passo;
  /** O conteúdo do passo 1, além do resumo (ex.: «Pedir a um agente»). */
  revisao?: React.ReactNode;
}) {
  const { id, nome, estado, emVigor, temRascunho, spec } = dados;
  const ver = (p: Passo) => !passo || passo === p;
  const perguntas = spec.perguntas.length;
  return (
    <>
      <AdminHeading
        titulo={nome}
        descricao={ESTADO_INQUERITO[estado].nota}
        accao={
          <div className="flex flex-wrap items-center gap-3">
            <StateBadge rotulo={ESTADO_INQUERITO[estado]} />
            {escreve && estado !== 'rascunho' && (
              <form action={definirActivo}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="activo" value={estado === 'aberto' ? 'nao' : 'sim'} />
                <Button type="submit" variant="outline" size="sm">
                  {estado === 'aberto' ? 'Fechar o inquérito' : 'Reabrir o inquérito'}
                </Button>
              </form>
            )}
          </div>
        }
      />

      {erro ? (
        <p
          role="alert"
          className="mb-6 border border-[color:var(--color-signal-600)] px-4 py-3 text-sm text-[color:var(--color-signal-700)]"
        >
          {erro}
        </p>
      ) : null}
      {ok && OK[ok] ? (
        <p role="status" className="mb-6 border border-[color:var(--border)] px-4 py-3 text-sm">
          {OK[ok]}
        </p>
      ) : null}

      <p className="mb-6 text-sm text-[color:var(--muted)]">
        {emVigor ? (
          <>
            Versão {emVigor.versao} em vigor desde <DataHora valor={emVigor.publicadaEm} />.
          </>
        ) : (
          'Ainda sem versão publicada.'
        )}
        {temRascunho ? ' Há alterações guardadas por publicar.' : ''}
      </p>

      {passo ? <PassosInquerito base={`/admin/inqueritos/${id}`} activo={passo} /> : null}

      {passo === 'resumo' ? (
        <section aria-labelledby="resumo-inquerito" className="mb-8 max-w-2xl">
          <h2 id="resumo-inquerito" className="mb-3 text-lg font-medium">Resumo</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-[18px] border border-[color:var(--border)] p-4">
              <dt className="text-[color:var(--muted)]">Estado</dt>
              <dd className="mt-1 font-medium">{ESTADO_INQUERITO[estado].texto}</dd>
            </div>
            <div className="rounded-[18px] border border-[color:var(--border)] p-4">
              <dt className="text-[color:var(--muted)]">Perguntas no rascunho</dt>
              <dd className="mt-1 font-medium">{perguntas}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-[color:var(--muted)]">
            Antes de publicar, peça a um agente que reveja as perguntas (clareza, viés, ordem). Ele só sugere; quem decide é a equipa.
          </p>
          {revisao}
        </section>
      ) : null}

      {ver('partilha') ? children : null}

      {!ver('perguntas') ? null : escreve ? (
        <Construtor
          id={id}
          nomeInicial={nome}
          specInicial={spec}
          temRascunho={temRascunho}
          guardar={guardar}
          reservadas={dados.reservadas}
          importar={importar}
          iaDisponivel={iaDisponivel}
          modeloIA={modeloIA}
        />
      ) : (
        <section aria-labelledby="previa-leitura" className="max-w-2xl">
          <h2 id="previa-leitura" className="mb-2 text-sm font-medium">
            Pré-visualização
          </h2>
          <p className="mb-4 text-sm text-[color:var(--muted)]">
            O seu papel permite ver, não editar.
          </p>
          <div
            data-surface="deep"
            className="bg-[color:var(--surface)] p-4 text-[color:var(--on-surface)]"
          >
            <SurveyRenderer modo="previa" spec={spec} />
          </div>
        </section>
      )}
    </>
  );
}
