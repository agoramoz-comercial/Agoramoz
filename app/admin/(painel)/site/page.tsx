import { EditorTexto } from '@/components/admin/site/EditorTexto';
import { AdminHeading } from '@/components/admin/primitives';
import { INDICE_SOLUCOES } from '@/content/i18n/paginas';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { textosV3 } from '@/lib/i18n/v3';
import { t } from '@/lib/i18n/texto';
import { CHAVES_SITE, LINGUAS_SITE, limparValor, type ChaveSite, type LinguaSite, type ValorSite } from '@/lib/site/campos';

export const metadata = { title: 'Textos do site' };

function padraoDe(chave: ChaveSite, lingua: LinguaSite): ValorSite {
  if (chave === 'inicio.hero') {
    const h = textosV3(lingua).hero;
    return { etiqueta: h.etiqueta, titulo: h.titulo, texto: h.texto, cta: h.cta, secundario: h.secundario };
  }
  return {
    eyebrow: t(INDICE_SOLUCOES.eyebrow, lingua),
    titulo: t(INDICE_SOLUCOES.titulo, lingua),
    lead: t(INDICE_SOLUCOES.lead, lingua),
  };
}

/** Textos do site editáveis (0026). Só administradores. */
export default async function SitePage() {
  await requireRole(['admin']);
  const sb = await createSessionClient();
  const blocos = await Promise.all(
    CHAVES_SITE.flatMap((chave) =>
      LINGUAS_SITE.map(async (lingua) => {
        const { data, error } = await sb.rpc('versoes_texto_site', { p_chave: chave, p_lingua: lingua });
        const versoes = (error ? [] : ((data ?? []) as { versao: number; publicado_em: string | null; valor: unknown }[])).map((v) => ({
          versao: v.versao,
          publicado: Boolean(v.publicado_em),
          valor: limparValor(chave, v.valor),
        }));
        return { chave, lingua, versoes, emFalta: Boolean(error) };
      }),
    ),
  );
  const emFalta = blocos.some((b) => b.emFalta);
  return (
    <>
      <AdminHeading
        titulo="Textos do site"
        descricao="Edite o topo da página inicial e o cabeçalho das Soluções. Publicar actualiza o site; cada versão fica guardada e pode ser reposta."
      />
      {emFalta && (
        <p role="alert" className="mb-4 text-sm text-[#9b1c1c]">
          Falta a migração 0026 na base de dados (aplicar-0026.sql). Até lá, o site mostra os textos do código.
        </p>
      )}
      <div className="grid gap-6">
        {blocos.map((b) => (
          <EditorTexto key={`${b.chave}-${b.lingua}`} chave={b.chave} lingua={b.lingua} padrao={padraoDe(b.chave, b.lingua)} versoes={b.versoes} />
        ))}
      </div>
    </>
  );
}
