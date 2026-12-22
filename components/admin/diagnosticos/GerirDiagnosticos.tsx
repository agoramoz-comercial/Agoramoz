'use client';

import { gerirDiagnosticos } from '@/lib/admin/diagnosticos-gestao-actions';
import { MOTIVOS_CANCELAR, type AccaoDiagnostico, type VistaDiagnosticos } from '@/lib/admin/diagnosticos-gestao';
import { GerirLote } from '@/components/admin/registos/GerirLote';

export { EscolherLinha } from '@/components/admin/registos/GerirLote';

const ROTULO: Record<AccaoDiagnostico, string> = {
  cancelar: 'Cancelar',
  repor: 'Repor na lista',
  apagar: 'Apagar',
  recuperar: 'Recuperar',
  eliminar: 'Eliminar de vez',
};

const EXPLICA: Record<AccaoDiagnostico, string> = {
  cancelar: 'Sai de «Por rever» e fica em «Cancelados». Pode repor quando quiser.',
  repor: 'Volta à lista no estado em que estava.',
  apagar: 'Passa para a reciclagem, de onde um administrador o pode recuperar. O contacto não é apagado.',
  recuperar: 'Volta à lista, com a oportunidade que tiver sido apagada em conjunto.',
  eliminar: 'Apaga o diagnóstico e as respostas para sempre. O contacto fica. Não há forma de desfazer.',
};

function corpo(accao: AccaoDiagnostico) {
  if (accao === 'cancelar')
    return (
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Motivo</legend>
        <div className="mt-1 grid grid-cols-2 gap-x-4">
          {Object.entries(MOTIVOS_CANCELAR).map(([v, t], i) => (
            <label key={v} className="flex min-h-11 items-center gap-2 text-sm">
              <input type="radio" name="motivo" value={v} defaultChecked={i === 0} className="size-4 accent-[#e9a35c]" />
              {t}
            </label>
          ))}
        </div>
      </fieldset>
    );
  if (accao === 'apagar')
    return (
      <label className="mt-4 flex items-start gap-3 text-sm">
        <input type="checkbox" name="oportunidade" value="sim" className="mt-0.5 size-5 shrink-0 accent-[#e9a35c]" />
        <span>
          Apagar também a oportunidade ligada no Pipeline
          <span className="block text-xs text-[color:var(--muted)]">
            As que estão ganhas ou têm proposta, factura ou encomenda ficam sempre.
          </span>
        </span>
      </label>
    );
  return null;
}

/** As acções dos diagnósticos (0047) sobre o lote genérico. */
export function GerirDiagnosticos({
  form,
  vista,
  accoes,
  ids,
}: {
  form: string;
  vista: VistaDiagnosticos;
  accoes: readonly AccaoDiagnostico[];
  ids?: readonly string[];
}) {
  return (
    <GerirLote
      form={form}
      accoes={accoes}
      ids={ids}
      campos={{ vista }}
      unidade={{ um: 'diagnóstico', varios: 'diagnósticos', genero: 'o' }}
      rotulos={ROTULO}
      explica={EXPLICA}
      confirmar={{ cancelar: 'Confirmar cancelamento' }}
      corpo={corpo}
      enviar={gerirDiagnosticos}
    />
  );
}
