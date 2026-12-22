'use client';

import { GerirLote } from '@/components/admin/registos/GerirLote';
import { Impacto } from '@/components/admin/registos/Impacto';
import { descreverImpacto, TIPO, type AccaoCrm, type TipoCrm, type VistaCrm } from '@/lib/admin/crm-gestao';
import { gerirCrm, impactoCrm } from '@/lib/admin/crm-gestao-actions';

const ROTULO: Record<AccaoCrm, string> = {
  arquivar: 'Arquivar',
  repor: 'Repor na lista',
  apagar: 'Apagar',
  recuperar: 'Recuperar',
  eliminar: 'Eliminar de vez',
};

const EXPLICA: Record<TipoCrm, Record<AccaoCrm, string>> = {
  deals: {
    arquivar: 'Sai das vistas e das contagens do Pipeline e fica em «Arquivadas». Pode repor quando quiser.',
    repor: 'Volta ao Pipeline, na fase em que estava.',
    apagar: 'Passa para a reciclagem, de onde um administrador a pode recuperar. O contacto fica.',
    recuperar: 'Volta ao Pipeline, na fase em que estava.',
    eliminar: 'Apaga a oportunidade e a sua cronologia para sempre. O contacto fica. Não há forma de desfazer.',
  },
  contacts: {
    arquivar: 'Sai da lista e fica em «Arquivados». As oportunidades continuam no Pipeline. Pode repor quando quiser.',
    repor: 'Volta à lista de contactos.',
    apagar: 'Passa para a reciclagem com as oportunidades e os diagnósticos, de onde um administrador pode recuperar tudo.',
    recuperar: 'Volta à lista, com as oportunidades e os diagnósticos apagados em conjunto.',
    eliminar: 'Apaga para sempre o contacto, as respostas, os consentimentos e a cronologia. Não há forma de desfazer.',
  },
  organisations: {
    arquivar: 'Sai da lista e fica em «Arquivadas». As pessoas e as oportunidades não mudam. Pode repor quando quiser.',
    repor: 'Volta à lista de organizações.',
    apagar: 'Passa para a reciclagem, de onde um administrador a pode recuperar com as ligações que tinha.',
    recuperar: 'Volta à lista, ligada às mesmas pessoas e oportunidades.',
    eliminar: 'Apaga a organização para sempre. As pessoas e as oportunidades ficam. Não há forma de desfazer.',
  },
};

// Funções estáveis, uma por tipo: o diálogo conta uma vez por abertura.
const CONTAR = {
  deals: (ids: string[]) => impactoCrm('deals', ids),
  contacts: (ids: string[]) => impactoCrm('contacts', ids),
  organisations: (ids: string[]) => impactoCrm('organisations', ids),
};

/** As acções do CRM (0048) sobre o lote genérico: lista (caixas) ou ficha (`ids`). */
export function GerirCrm({
  tipo,
  form,
  vista,
  accoes,
  ids,
}: {
  tipo: TipoCrm;
  form: string;
  vista: VistaCrm;
  accoes: readonly AccaoCrm[];
  ids?: readonly string[];
}) {
  return (
    <GerirLote
      form={form}
      accoes={accoes}
      ids={ids}
      campos={{ tipo, vista }}
      unidade={TIPO[tipo]}
      rotulos={ROTULO}
      explica={EXPLICA[tipo]}
      corpo={(accao, escolhidos) => (accao === 'apagar' || accao === 'eliminar' ? <Impacto ids={escolhidos} contar={CONTAR[tipo]} descrever={(i) => descreverImpacto(tipo, accao, i)} /> : null)}
      enviar={gerirCrm}
    />
  );
}
