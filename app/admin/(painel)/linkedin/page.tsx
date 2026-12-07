import { AccoesPost, NovoPost } from '@/components/admin/linkedin/PainelLinkedin';
import { AdminHeading, DataHora, EmptyState } from '@/components/admin/primitives';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { paraMaputo } from '@/lib/agendamento/manual';
import { podeAprovar, podeEditar, ROTULO_ESTADO_POST, ROTULO_PERFIL, type EstadoPost, type Perfil } from '@/lib/linkedin/posts';

export const metadata = { title: 'LinkedIn' };

interface Post {
  id: string;
  perfil: Perfil;
  autor_id: string;
  texto: string;
  estado: EstadoPost;
  agendado_para: string | null;
  origem: string;
  fonte: string | null;
  publicado_em: string | null;
  erro: string | null;
  criado_em: string;
}

/**
 * LNK-01 — Publicações LinkedIn. A IA escreve rascunhos a partir de material
 * real; o dono aprova o seu perfil, o admin aprova a página da empresa; o n8n
 * publica o que está aprovado, pela API oficial do LinkedIn.
 */
export default async function LinkedinPage() {
  const sessao = await requireStaff();
  const escreve = podeEscrever(sessao.papel);
  const sb = await createSessionClient();
  const { data, error } = await sb
    .from('linkedin_posts')
    .select('id, perfil, autor_id, texto, estado, agendado_para, origem, fonte, publicado_em, erro, criado_em')
    .order('criado_em', { ascending: false })
    .limit(100);
  const posts = (data ?? []) as Post[];
  return (
    <div className="grid gap-8">
      <AdminHeading
        titulo="LinkedIn"
        descricao="A IA propõe, a pessoa aprova, o n8n publica. Perfil pessoal: aprova o dono. Página da empresa: aprova o admin."
      />
      {error ? <EmptyState titulo="Falta aplicar a migração 0032." /> : null}
      {escreve ? <NovoPost podeEmpresa /> : null}
      <section className="grid gap-4">
        <h2 className="text-lg font-medium">Publicações</h2>
        {posts.length === 0 ? <EmptyState titulo="Ainda não há publicações." /> : null}
        {posts.map((p) => {
          const meu = p.autor_id === sessao.userId;
          return (
            <article key={p.id} className="grid gap-3 border border-[color:var(--border)] p-4">
              <p className="text-xs text-[color:var(--muted)]">
                {p.perfil === 'pessoal' ? (meu ? ROTULO_PERFIL.pessoal : 'Perfil de um colega') : ROTULO_PERFIL.empresa} · {ROTULO_ESTADO_POST[p.estado]}
                {p.origem === 'ia' ? ' · gerado com IA' : ''}
                {p.agendado_para ? (
                  <>
                    {' · para '}
                    <DataHora valor={p.agendado_para} />
                  </>
                ) : null}
                {p.publicado_em ? (
                  <>
                    {' · publicado '}
                    <DataHora valor={p.publicado_em} />
                  </>
                ) : null}
              </p>
              <p className="text-sm whitespace-pre-wrap">{p.texto}</p>
              {p.fonte ? <p className="text-xs text-[color:var(--muted)]">Fonte: {p.fonte}</p> : null}
              {p.erro ? <p className="text-sm text-[color:var(--signal)]">{p.erro}</p> : null}
              {escreve ? (
                <AccoesPost
                  id={p.id}
                  texto={p.texto}
                  agendado={paraMaputo(p.agendado_para)}
                  fonte={p.fonte}
                  perfil={p.perfil}
                  edita={podeEditar(p, sessao.userId, sessao.papel)}
                  aprova={podeAprovar(p, sessao.userId, sessao.papel)}
                />
              ) : null}
            </article>
          );
        })}
      </section>
    </div>
  );
}
