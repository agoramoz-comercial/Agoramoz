'use client';

import { GerirLote } from '@/components/admin/registos/GerirLote';
import { Impacto } from '@/components/admin/registos/Impacto';
import {
  CONTEUDO,
  descreverImpactoConteudo,
  type AccaoConteudo,
  type TipoConteudo,
  type VistaConteudo,
} from '@/lib/admin/conteudos-gestao';
import { gerirConteudos, impactoConteudos } from '@/lib/admin/conteudos-gestao-actions';

const ROTULO: Record<AccaoConteudo, string> = { arquivar: 'Arquivar', repor: 'Repor', eliminar: 'Eliminar de vez' };

const EXPLICA: Record<TipoConteudo, Record<AccaoConteudo, string>> = {
  propostas: {
    arquivar: 'Sai da lista e fica em «Arquivadas», com o estado e as versões que tem. Pode repor quando quiser.',
    repor: 'Volta à lista no estado em que estava. As arquivadas antes desta opção voltam como rascunho.',
    eliminar: 'Apaga o rascunho e todas as versões para sempre. Só se eliminam propostas nunca enviadas. Não há forma de desfazer.',
  },
  news_artigos: {
    arquivar: 'Sai do jornal, se lá estiver, e fica em «Arquivado». O endereço deixa de abrir. Pode repor quando quiser.',
    repor: 'Volta como rascunho. Só regressa ao jornal quando alguém o rever e publicar.',
    eliminar: 'Apaga o rascunho, a análise e a fotografia para sempre. Só se eliminam artigos nunca publicados. Não há forma de desfazer.',
  },
  news_anuncios: {
    arquivar: 'Desliga o anúncio e tira-o da lista. Os números ficam guardados. Pode repor quando quiser.',
    repor: 'Volta à lista, desligado. Ligue-o quando o quiser no jornal.',
    eliminar: '',
  },
};

// Funções estáveis, uma por tipo: o diálogo conta uma vez por abertura.
const CONTAR = {
  propostas: (ids: string[]) => impactoConteudos('propostas', ids),
  news_artigos: (ids: string[]) => impactoConteudos('news_artigos', ids),
  news_anuncios: (ids: string[]) => impactoConteudos('news_anuncios', ids),
};

/** As acções dos conteúdos (0049) sobre o lote genérico: lista (caixas) ou ficha (`ids`). */
export function GerirConteudos({
  tipo,
  form,
  vista,
  accoes,
  ids,
}: {
  tipo: TipoConteudo;
  form: string;
  vista: VistaConteudo;
  accoes: readonly AccaoConteudo[];
  ids?: readonly string[];
}) {
  return (
    <GerirLote
      form={form}
      accoes={accoes}
      ids={ids}
      campos={{ tipo, vista }}
      unidade={CONTEUDO[tipo]}
      rotulos={ROTULO}
      explica={EXPLICA[tipo]}
      corpo={(accao, escolhidos) =>
        accao === 'eliminar' || (accao === 'arquivar' && tipo !== 'propostas') ? (
          <Impacto ids={escolhidos} contar={CONTAR[tipo]} descrever={(i) => descreverImpactoConteudo(tipo, accao, i)} />
        ) : null
      }
      enviar={gerirConteudos}
    />
  );
}
