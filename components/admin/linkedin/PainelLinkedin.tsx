'use client';

import { useActionState, useState } from 'react';
import { criarPost, decidirPost, editarPost, gerarComIa, type EstadoLinkedinForm } from '@/lib/admin/linkedin-actions';
import { LIMITE_TEXTO, ROTULO_PERFIL, type Perfil } from '@/lib/linkedin/posts';

const campo = 'w-full rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2';
const botao = 'min-h-11 border border-[color:var(--border)] px-4 text-sm disabled:opacity-60';

function Mensagem({ e }: { e: EstadoLinkedinForm | { ok: false; mensagem: string } | null }) {
  return e && 'mensagem' in e ? (
    <p role="status" className={e.ok ? 'text-sm' : 'text-sm text-[color:var(--signal)]'}>
      {e.mensagem}
    </p>
  ) : null;
}

function EscolherPerfil({ v, onChange }: { v: Perfil; onChange?: (p: Perfil) => void }) {
  return (
    <label className="grid gap-1 text-sm">
      Onde publicar
      <select name="perfil" defaultValue={v} onChange={(e) => onChange?.(e.target.value as Perfil)} className={`${campo} min-h-11`}>
        <option value="pessoal">{ROTULO_PERFIL.pessoal}</option>
        <option value="empresa">{ROTULO_PERFIL.empresa} (aprovação do admin)</option>
      </select>
    </label>
  );
}

function CamposPost({ texto, agendado, fonte }: { texto?: string; agendado?: string; fonte?: string | null }) {
  const [n, setN] = useState(texto?.length ?? 0);
  return (
    <>
      <label className="grid gap-1 text-sm">
        Texto{' '}
        <span className="text-xs text-[color:var(--muted)]">
          {n} / {LIMITE_TEXTO}
        </span>
        <textarea
          name="texto"
          required
          rows={9}
          maxLength={LIMITE_TEXTO}
          defaultValue={texto}
          onChange={(e) => setN(e.target.value.length)}
          className={campo}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          Publicar em (hora de Maputo, vazio = logo que aprovado)
          <input type="datetime-local" name="agendado" defaultValue={agendado} className={`${campo} min-h-11`} />
        </label>
        <label className="grid gap-1 text-sm">
          Fonte (notícia, lei, curso)
          <input name="fonte" maxLength={300} defaultValue={fonte ?? ''} className={`${campo} min-h-11`} />
        </label>
      </div>
    </>
  );
}

/** Gerar com IA → escolher uma versão → rever → guardar como rascunho. */
export function NovoPost({ podeEmpresa }: { podeEmpresa: boolean }) {
  const [perfil, setPerfil] = useState<Perfil>('pessoal');
  const [g, gerar, aGerar] = useActionState(gerarComIa, null);
  const [e, guardar, aGuardar] = useActionState(criarPost, null);
  const [escolhido, setEscolhido] = useState<{ texto: string; chave: number } | null>(null);
  const fonte = g?.ok ? g.fonte : '';
  return (
    <div className="grid gap-6">
      <form action={gerar} className="grid gap-3 border border-[color:var(--border)] p-4">
        <h2 className="font-medium">Gerar com IA</h2>
        {podeEmpresa ? <EscolherPerfil v={perfil} onChange={setPerfil} /> : <input type="hidden" name="perfil" value="pessoal" />}
        <label className="grid gap-1 text-sm">
          Tema
          <input name="tema" required maxLength={200} placeholder="Ex.: o que muda com a nova lei do trabalho" className={`${campo} min-h-11`} />
        </label>
        <label className="grid gap-1 text-sm">
          Material (cole a notícia, o artigo da lei ou os seus apontamentos — a IA só usa isto)
          <textarea name="material" rows={5} maxLength={8000} className={campo} />
        </label>
        <button disabled={aGerar} className={botao}>
          {aGerar ? 'A gerar…' : 'Gerar duas versões'}
        </button>
        <Mensagem e={g && !g.ok ? g : null} />
        {g?.ok
          ? g.rascunhos.map((t, i) => (
              <div key={i} className="grid gap-2 border-t border-[color:var(--border)] pt-3">
                <p className="text-sm whitespace-pre-wrap">{t}</p>
                <button type="button" className={botao} onClick={() => setEscolhido({ texto: t, chave: Date.now() })}>
                  Usar esta versão
                </button>
              </div>
            ))
          : null}
      </form>
      <form key={escolhido?.chave ?? 0} action={guardar} className="grid gap-3 border border-[color:var(--border)] p-4">
        <h2 className="font-medium">Novo rascunho</h2>
        <input type="hidden" name="origem" value={escolhido ? 'ia' : 'manual'} />
        {podeEmpresa ? <EscolherPerfil v={perfil} /> : <input type="hidden" name="perfil" value="pessoal" />}
        <CamposPost texto={escolhido?.texto} fonte={escolhido ? fonte : ''} />
        <button disabled={aGuardar} className={botao}>
          {aGuardar ? 'A guardar…' : 'Guardar rascunho'}
        </button>
        <Mensagem e={e} />
      </form>
    </div>
  );
}

export function AccoesPost({
  id,
  texto,
  agendado,
  fonte,
  perfil,
  edita,
  aprova,
}: {
  id: string;
  texto: string;
  agendado: string;
  fonte: string | null;
  perfil: Perfil;
  edita: boolean;
  aprova: boolean;
}) {
  const [d, decidir, aDecidir] = useActionState(decidirPost, null);
  const [e, editar, aEditar] = useActionState(editarPost, null);
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        {aprova
          ? (['aprovar', 'recusar'] as const).map((k) => (
              <form key={k} action={decidir}>
                <input type="hidden" name="id" value={id} />
                <button name="decisao" value={k} disabled={aDecidir} className={botao}>
                  {k === 'aprovar' ? 'Aprovar e pôr na fila' : 'Recusar'}
                </button>
              </form>
            ))
          : null}
        {edita ? (
          <form
            action={decidir}
            onSubmit={(ev) => {
              if (!confirm('Apagar esta publicação?')) ev.preventDefault();
            }}
          >
            <input type="hidden" name="id" value={id} />
            <button name="decisao" value="apagar" disabled={aDecidir} className={botao}>
              Apagar
            </button>
          </form>
        ) : null}
      </div>
      <Mensagem e={d} />
      {edita ? (
        <details>
          <summary className="cursor-pointer text-sm">Editar</summary>
          <form action={editar} className="mt-3 grid gap-3">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="perfil" value={perfil} />
            <CamposPost texto={texto} agendado={agendado} fonte={fonte} />
            <button disabled={aEditar} className={botao}>
              {aEditar ? 'A guardar…' : 'Guardar'}
            </button>
            <Mensagem e={e} />
          </form>
        </details>
      ) : null}
    </div>
  );
}
