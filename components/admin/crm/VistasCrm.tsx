import { FiltrosPilula } from '@/components/admin/FiltrosPilula';
import { DataHora, DataTable, EmptyState } from '@/components/admin/primitives';
import { EscolherLinha } from '@/components/admin/registos/GerirLote';
import { accoesCrm, ARQUIVADOS, hrefVista, quantos, RECICLAGEM, TIPO, type TipoCrm, type VistaCrm } from '@/lib/admin/crm-gestao';
import { diasRestantes } from '@/lib/admin/diagnosticos-gestao';
import { FASE_OPORTUNIDADE, type FaseOportunidade } from '@/lib/admin/labels';
import type { ApagadoCrm } from '@/lib/crm/gestao-leitura';
import { GerirCrm } from './GerirCrm';

/** Activos · Arquivados · Reciclagem (esta só para a administração). */
export function PilulasCrm({
  tipo,
  vista,
  papel,
  contagens,
}: {
  tipo: TipoCrm;
  vista: VistaCrm;
  papel: string;
  contagens: { activos: number | null; arquivados: number | null; apagados: number | null };
}) {
  const g = TIPO[tipo].genero;
  const itens = [
    { rotulo: `Activ${g}s`, href: hrefVista(tipo, 'activos'), contagem: contagens.activos, activa: vista === 'activos' },
    { rotulo: `Arquivad${g}s`, href: hrefVista(tipo, ARQUIVADOS), contagem: contagens.arquivados, activa: vista === ARQUIVADOS },
    ...(papel === 'admin'
      ? [{ rotulo: 'Reciclagem', href: hrefVista(tipo, RECICLAGEM), contagem: contagens.apagados, activa: vista === RECICLAGEM }]
      : []),
  ];
  return <FiltrosPilula rotulo="Filtrar por situação" itens={itens} />;
}

/** O que foi apagado, com recuperar e eliminar em lote. `null`: não se conseguiu ler. */
export function ReciclagemCrm({ tipo, itens, papel }: { tipo: TipoCrm; itens: readonly ApagadoCrm[] | null; papel: string }) {
  if (itens === null)
    return (
      <p role="alert" className="mb-6 border border-[color:var(--color-signal-700)] px-4 py-3 text-sm">
        Não foi possível ler a reciclagem. Recarregue a página.
      </p>
    );
  const form = `reciclagem-${tipo}`;
  return (
    <>
      <p className="mb-4 max-w-[70ch] text-sm text-[color:var(--muted)]">
        O que apaga fica aqui e pode ser recuperado. Nada é eliminado sozinho: passados 30 dias, um administrador decide.
      </p>
      {itens.length > 0 ? <GerirCrm tipo={tipo} form={form} vista={RECICLAGEM} accoes={accoesCrm(RECICLAGEM, papel)} /> : null}
      <DataTable
        legenda={`Reciclagem: ${TIPO[tipo].varios}, do que foi apagado há menos tempo para o mais antigo`}
        linhas={itens}
        chaveDe={(l) => l.id}
        vazio={<EmptyState titulo="A reciclagem está vazia." />}
        colunas={[
          { chave: 'escolher', cabecalho: '', render: (l) => <EscolherLinha form={form} id={l.id} rotulo={l.nome} /> },
          {
            chave: 'nome',
            cabecalho: 'Nome',
            render: (l) => (
              <>
                <span className="block">{l.nome}</span>
                <span className="block text-xs text-[color:var(--muted)]">
                  {tipo === 'deals' ? (FASE_OPORTUNIDADE[l.detalhe as FaseOportunidade]?.texto ?? '') : l.detalhe}
                </span>
              </>
            ),
          },
          {
            chave: 'ligados',
            cabecalho: 'Volta com',
            render: (l) => (l.ligados > 0 ? quantos(l.ligados, 'registo ligado', 'registos ligados') : <span className="text-[color:var(--muted)]">—</span>),
          },
          { chave: 'quando', cabecalho: 'Apagado', render: (l) => <DataHora valor={l.apagado_em} /> },
          {
            chave: 'prazo',
            cabecalho: 'Prazo',
            render: (l) => (diasRestantes(l.apagado_em) > 0 ? quantos(diasRestantes(l.apagado_em), 'dia', 'dias') : 'Prazo terminado'),
          },
        ]}
      />
    </>
  );
}

/** Na ficha: as acções deste registo e, se estiver arquivado, o aviso. */
export function GestaoFicha({ tipo, id, arquivadoEm, papel }: { tipo: TipoCrm; id: string; arquivadoEm: string | null | undefined; papel: string }) {
  const { um, genero: g } = TIPO[tipo];
  const vista: VistaCrm = arquivadoEm ? ARQUIVADOS : 'activos';
  return (
    <>
      {arquivadoEm ? (
        <p className="mb-4 rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface-raised)] p-4 text-sm">
          {um[0]!.toUpperCase() + um.slice(1)} arquivad{g} em <DataHora valor={arquivadoEm} />. Não aparece na lista.
        </p>
      ) : null}
      <div className="mb-6 empty:hidden">
        <GerirCrm tipo={tipo} form={`gerir-${tipo}`} vista={vista} accoes={accoesCrm(vista, papel)} ids={[id]} />
      </div>
    </>
  );
}
