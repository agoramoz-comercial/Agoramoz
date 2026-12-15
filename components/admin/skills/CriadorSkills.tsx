'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import {
  ESPEC_VAZIA,
  NIVEIS,
  PLATAFORMAS,
  gerar,
  pacote,
  podeGerar,
  slugSkill,
  validar,
  type Anexo,
  type EspecSkill,
  type Nivel,
  type Plataforma,
} from '@/lib/skills/gerador';
import { MODELOS_SKILL } from '@/lib/skills/modelos';
import { criarZip } from '@/lib/skills/zip';
import { cn } from '@/lib/utils/cn';

const CHAVE = 'agoramoz.criador-skills.v1';
const campo = 'mt-1.5 w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm';
const rotulo = 'block text-sm font-medium';
const ajuda = 'mt-1 text-xs text-[color:var(--muted)]';

type ListaAnexo = 'referencias' | 'scripts' | 'modelos';
const linhas = (s: string) =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

/** SKL-UI-01 — Criador de skills: um formulário, todas as plataformas, tudo no browser. */
export function CriadorSkills() {
  const [e, setE] = useState<EspecSkill>(ESPEC_VAZIA);
  const [passos, setPassos] = useState('');
  const [regras, setRegras] = useState('');
  const [plats, setPlats] = useState<Plataforma[]>(['claude', 'cursor', 'agents', 'lovable', 'base44']);
  const [ver, setVer] = useState<Plataforma>('claude');
  const [nomeManual, setNomeManual] = useState(false);

  useEffect(() => {
    try {
      const g = localStorage.getItem(CHAVE);
      if (!g) return;
      const d = JSON.parse(g) as { e: EspecSkill; passos: string; regras: string };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- rascunho lido do browser só depois de montar
      setE({ ...ESPEC_VAZIA, ...d.e });
      setPassos(d.passos ?? '');
      setRegras(d.regras ?? '');
      setNomeManual(true);
    } catch {
      /* rascunho opcional */
    }
  }, []);

  const espec: EspecSkill = useMemo(() => ({ ...e, passos: linhas(passos), regras: linhas(regras) }), [e, passos, regras]);
  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ e, passos, regras }));
    } catch {
      /* sem armazenamento: segue sem rascunho */
    }
  }, [e, passos, regras]);

  const problemas = validar(espec);
  const pronto = podeGerar(espec) && plats.length > 0;
  const previa = pronto || espec.nome ? gerar({ ...espec, nome: espec.nome || 'nova-skill' }, ver) : [];

  const mudar = <K extends keyof EspecSkill>(k: K, v: EspecSkill[K]) => setE((x) => ({ ...x, [k]: v }));

  function aplicarModelo(id: string) {
    const m = MODELOS_SKILL.find((x) => x.id === id);
    if (!m) return;
    setE({ ...ESPEC_VAZIA, ...m.espec });
    setPassos(m.espec.passos.join('\n'));
    setRegras(m.espec.regras.join('\n'));
    setNomeManual(true);
  }

  function descarregar() {
    const zip = criarZip(pacote(espec, plats));
    const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${espec.nome}-nivel${espec.nivel}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function anexos(lista: ListaAnexo, titulo: string, nivel: Nivel, dica: string) {
    const itens = e[lista];
    const desligado = e.nivel < nivel;
    const alterarAnexo = (i: number, a: Partial<Anexo>) =>
      mudar(
        lista,
        itens.map((x, j) => (j === i ? { ...x, ...a } : x)),
      );
    return (
      <fieldset className={cn('rounded-lg border border-[color:var(--border)] p-4', desligado && 'opacity-50')}>
        <legend className="px-1 text-sm font-medium">
          {titulo} <span className="text-xs font-normal text-[color:var(--muted)]">(nível {nivel}+)</span>
        </legend>
        <p className={ajuda}>{dica}</p>
        {itens.map((a, i) => (
          <div key={i} className="mt-3 grid gap-2">
            <div className="flex gap-2">
              <input
                aria-label={`Nome do ficheiro ${i + 1}`}
                className={cn(campo, 'mt-0')}
                value={a.nome}
                onChange={(ev) => alterarAnexo(i, { nome: ev.target.value })}
                placeholder="ex.: guia.md"
              />
              <button
                type="button"
                aria-label="Remover"
                onClick={() =>
                  mudar(
                    lista,
                    itens.filter((_, j) => j !== i),
                  )
                }
                className="rounded-md border border-[color:var(--border)] px-3 hover:bg-black/5"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
            <textarea
              aria-label={`Conteúdo de ${a.nome || 'ficheiro'}`}
              rows={5}
              className={cn(campo, 'mt-0 font-mono text-xs')}
              value={a.conteudo}
              onChange={(ev) => alterarAnexo(i, { conteudo: ev.target.value })}
            />
          </div>
        ))}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={desligado}
            onClick={() => mudar(lista, [...itens, { nome: '', conteudo: '' }])}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[color:var(--border)] px-3 text-sm hover:bg-black/5 disabled:cursor-not-allowed"
          >
            <Plus className="size-4" aria-hidden /> Escrever
          </button>
          <label
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[color:var(--border)] px-3 text-sm hover:bg-black/5',
              desligado ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          >
            <Upload className="size-4" aria-hidden /> Importar ficheiro de texto
            <input
              type="file"
              multiple
              disabled={desligado}
              className="sr-only"
              onChange={async (ev) => {
                const fs = Array.from(ev.target.files ?? []).filter((f) => f.size <= 512_000);
                const novos = await Promise.all(fs.map(async (f) => ({ nome: f.name.replace(/[^A-Za-z0-9._-]/g, '-'), conteudo: await f.text() })));
                mudar(lista, [...itens, ...novos]);
                ev.target.value = '';
              }}
            />
          </label>
        </div>
      </fieldset>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <form className="grid gap-5" onSubmit={(ev) => ev.preventDefault()}>
        <div>
          <label htmlFor="modelo" className={rotulo}>
            Começar de um modelo
          </label>
          <select id="modelo" className={campo} defaultValue="" onChange={(ev) => aplicarModelo(ev.target.value)}>
            <option value="">— em branco —</option>
            {MODELOS_SKILL.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className={rotulo}>Nível</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {NIVEIS.map((n) => (
              <label
                key={n.n}
                className={cn(
                  'cursor-pointer rounded-lg border p-3 text-sm',
                  e.nivel === n.n ? 'border-[color:var(--on-surface)] bg-black/5' : 'border-[color:var(--border)]',
                )}
              >
                <input type="radio" name="nivel" className="sr-only" checked={e.nivel === n.n} onChange={() => mudar('nivel', n.n)} />
                <span className="font-medium">{n.nome}</span>
                <span className="mt-1 block text-xs text-[color:var(--muted)]">{n.resumo}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="titulo" className={rotulo}>
              Título
            </label>
            <input
              id="titulo"
              className={campo}
              value={e.titulo}
              onChange={(ev) => setE((x) => ({ ...x, titulo: ev.target.value, nome: nomeManual ? x.nome : slugSkill(ev.target.value) }))}
              placeholder="Proposta comercial AGORAMOZ"
            />
          </div>
          <div>
            <label htmlFor="nome" className={rotulo}>
              Nome técnico
            </label>
            <input
              id="nome"
              className={cn(campo, 'font-mono')}
              value={e.nome}
              onChange={(ev) => {
                setNomeManual(true);
                mudar('nome', ev.target.value);
              }}
              placeholder="proposta-comercial"
            />
          </div>
        </div>

        <div>
          <label htmlFor="descricao" className={rotulo}>
            O que faz (nível 1)
          </label>
          <p className={ajuda}>Uma ou duas frases. É o que o agente lê sempre para decidir se a usa.</p>
          <textarea id="descricao" rows={2} className={campo} value={e.descricao} onChange={(ev) => mudar('descricao', ev.target.value)} />
        </div>
        <div>
          <label htmlFor="quando" className={rotulo}>
            Quando usar
          </label>
          <p className={ajuda}>Pedidos, palavras-chave ou ficheiros que a devem accionar.</p>
          <textarea
            id="quando"
            rows={2}
            className={campo}
            value={e.quando}
            onChange={(ev) => mudar('quando', ev.target.value)}
            placeholder="o utilizador pede uma proposta, orçamento ou cotação para um cliente"
          />
        </div>
        <div>
          <label htmlFor="instrucoes" className={rotulo}>
            Instruções (nível 2)
          </label>
          <textarea id="instrucoes" rows={6} className={campo} value={e.instrucoes} onChange={(ev) => mudar('instrucoes', ev.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="passos" className={rotulo}>
              Passos <span className="font-normal text-[color:var(--muted)]">(um por linha)</span>
            </label>
            <textarea id="passos" rows={5} className={campo} value={passos} onChange={(ev) => setPassos(ev.target.value)} />
          </div>
          <div>
            <label htmlFor="regras" className={rotulo}>
              Regras e proibições <span className="font-normal text-[color:var(--muted)]">(uma por linha)</span>
            </label>
            <textarea id="regras" rows={5} className={campo} value={regras} onChange={(ev) => setRegras(ev.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="exemplos" className={rotulo}>
            Exemplos
          </label>
          <textarea
            id="exemplos"
            rows={4}
            className={campo}
            value={e.exemplos}
            onChange={(ev) => mudar('exemplos', ev.target.value)}
            placeholder={'Pedido: «…»\nResposta esperada: …'}
          />
        </div>

        {anexos('referencias', 'Referências', 2, 'Documentos que o agente consulta só quando precisa: tabelas de preços, guias de marca, políticas.')}
        {anexos('scripts', 'Scripts', 3, 'Código que o agente executa (Python, Node, Bash): cálculos, validações, geração de ficheiros.')}
        {anexos('modelos', 'Modelos (assets)', 3, 'Modelos de saída: estrutura de documento, e-mail, JSON.')}

        <div>
          <label htmlFor="globs" className={rotulo}>
            Ficheiros a que se aplica <span className="font-normal text-[color:var(--muted)]">(opcional, Cursor e Copilot)</span>
          </label>
          <input id="globs" className={cn(campo, 'font-mono')} value={e.globs} onChange={(ev) => mudar('globs', ev.target.value)} placeholder="**/*.tsx" />
        </div>
      </form>

      <aside className="grid h-fit gap-5 lg:sticky lg:top-24">
        <fieldset className="rounded-lg border border-[color:var(--border)] p-4">
          <legend className="px-1 text-sm font-medium">Plataformas</legend>
          <div className="grid gap-1.5">
            {PLATAFORMAS.map((p) => (
              <label key={p.id} className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={plats.includes(p.id)}
                  onChange={(ev) => setPlats((x) => (ev.target.checked ? [...x, p.id] : x.filter((y) => y !== p.id)))}
                />
                <span>
                  {p.nome} <span className="block text-xs text-[color:var(--muted)]">{p.onde}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <section aria-labelledby="t-verif" className="rounded-lg border border-[color:var(--border)] p-4">
          <h2 id="t-verif" className="text-sm font-medium">
            Verificação
          </h2>
          {problemas.length === 0 ? (
            <p className="mt-2 text-sm text-[#067647]">Pronta: cumpre o formato e as boas práticas.</p>
          ) : (
            <ul className="mt-2 grid gap-1.5 text-sm">
              {problemas.map((p, i) => (
                <li key={i} className={p.grave ? 'text-[#b42318]' : 'text-[color:var(--muted)]'}>
                  {p.grave ? '✕' : '!'} {p.mensagem}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            disabled={!pronto}
            onClick={descarregar}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[color:var(--on-surface)] px-4 text-sm font-medium text-[color:var(--surface)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="size-4" aria-hidden /> Descarregar pacote (.zip)
          </button>
          <button
            type="button"
            onClick={() => {
              setE(ESPEC_VAZIA);
              setPassos('');
              setRegras('');
              setNomeManual(false);
            }}
            className="mt-2 w-full text-xs text-[color:var(--muted)] underline"
          >
            Limpar e começar de novo
          </button>
        </section>

        <section aria-labelledby="t-previa" className="rounded-lg border border-[color:var(--border)] p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="t-previa" className="text-sm font-medium">
              Pré-visualização
            </h2>
            <select
              aria-label="Plataforma a pré-visualizar"
              className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-2 py-1 text-xs"
              value={ver}
              onChange={(ev) => setVer(ev.target.value as Plataforma)}
            >
              {PLATAFORMAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </div>
          {previa.length === 0 ? (
            <p className="mt-2 text-sm text-[color:var(--muted)]">Preencha o título para ver o resultado.</p>
          ) : (
            previa.map((f) => (
              <details key={f.caminho} open={f === previa[0]} className="mt-3">
                <summary className="cursor-pointer font-mono text-xs">{f.caminho}</summary>
                <pre className="mt-2 max-h-80 overflow-auto rounded-md bg-black/5 p-3 text-xs whitespace-pre-wrap">{f.conteudo}</pre>
              </details>
            ))
          )}
        </section>
      </aside>
    </div>
  );
}
