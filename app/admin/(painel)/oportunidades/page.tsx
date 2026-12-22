import { MemoriaLista } from '@/components/admin/MemoriaLista';
import { Feedback } from '@/components/admin/Feedback';
import { AdminHeading } from '@/components/admin/primitives';
import { PipelineVista } from '@/components/admin/crm/PipelineVista';
import { GerirOportunidades } from '@/components/admin/crm/GerirOportunidades';
import { PilulasCrm, ReciclagemCrm } from '@/components/admin/crm/VistasCrm';
import { accoesCrm, ARQUIVADOS, lerFeitoCrm, lerVista, RECICLAGEM } from '@/lib/admin/crm-gestao';
import { lerGestaoCrm } from '@/lib/crm/gestao-leitura';
import { TEXTOS_OK_CRM } from '@/components/admin/crm/partes';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { crmOperacional } from '@/lib/crm/activacao';
import { lerEquipa, lerOportunidades } from '@/lib/crm/leitura';
import { aplicarVista, filtrarDono, lerFiltros, ordenar, VISTAS, type Vista } from '@/lib/crm/pipeline';

export const metadata = { title: 'Pipeline' };

export default async function OportunidadesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const filtros = lerFiltros(p);
  const sessao = await requireStaff();
  const supabase = await createSessionClient();
  const arquivadas = filtros.vista === 'arquivadas';
  const vista = arquivadas ? ARQUIVADOS : lerVista(p.vista, sessao.papel);
  const feito = lerFeitoCrm('deals', p.ok);

  // `null` (leitura falhou por outra razão) trata-se como não activo: mostra
  // o essencial em vez de partir, e o aviso diz o que falta.
  const activo = (await crmOperacional(supabase)) === true;
  const escreve = podeEscrever(sessao.papel);
  const [lido, equipa, ct, gestao] = await Promise.all([
    lerOportunidades(supabase, { fase: filtros.fase, canal: filtros.canal, campanha: filtros.campanha, arquivadas }, activo),
    lerEquipa(supabase),
    escreve ? supabase.from('contacts').select('id, name, organisations(name)').is('arquivado_em', null).order('created_at', { ascending: false }).limit(1000) : null,
    lerGestaoCrm(supabase, 'deals', sessao.papel),
  ]);
  const contactos = ((ct?.data ?? []) as unknown as { id: string; name: string; organisations: { name: string } | null }[]).map((c) => ({
    id: c.id,
    nome: c.organisations?.name ? `${c.name} · ${c.organisations.name}` : c.name,
  }));

  const agora = new Date();
  // O responsável (drill-down do painel) filtra antes das vistas: as contagens dos separadores batem com a lista.
  const todas = filtrarDono(lido?.itens ?? [], filtros.dono);
  const contagens = Object.fromEntries(VISTAS.map((v) => [v, aplicarVista(todas, v, sessao.userId, agora).length])) as Record<Vista, number>;
  const itens = ordenar(aplicarVista(todas, filtros.vista, sessao.userId, agora), filtros.ordem, filtros.sentido);

  return (
    <>
      <MemoriaLista chave="oportunidades" />
      <AdminHeading
        titulo="Pipeline"
        descricao="Cada oportunidade com a sua fase, o seu dono e o próximo passo. As vistas e a ordem ficam no endereço: pode partilhá-lo."
      />
      {escreve ? <GerirOportunidades contactos={contactos} /> : null}
      <Feedback erro={p.erro} ok={p.ok} textos={feito && p.ok ? { [p.ok]: feito } : TEXTOS_OK_CRM} />
      <PilulasCrm tipo="deals" vista={vista} papel={sessao.papel} contagens={{ ...gestao, apagados: gestao.apagados?.length ?? null }} />
      {vista === RECICLAGEM ? <ReciclagemCrm tipo="deals" itens={gestao.apagados} papel={sessao.papel} /> : null}
      {lido === null ? (
        <p role="alert" className="mb-6 border border-[color:var(--color-signal-700)] px-4 py-3 text-sm">
          Não foi possível ler as oportunidades. Recarregue a página; se persistir, veja o estado da base.
        </p>
      ) : null}
      {vista === RECICLAGEM ? null : (
        <PipelineVista
          accoes={accoesCrm(vista, sessao.papel)}
          filtros={filtros}
          itens={itens}
          contagens={contagens}
          truncado={lido?.truncado ?? false}
          activo={activo}
          escreve={escreve}
          eu={sessao.userId}
          nomes={new Map((equipa ?? []).map((e) => [e.id, e.nome]))}
          agora={agora}
        />
      )}
    </>
  );
}
