const campo = 'min-h-11 w-full rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3';

export interface ValoresOrganizacao {
  nome?: string;
  website?: string | null;
  telefone?: string | null;
  email?: string | null;
  colaboradores?: number | null;
  setor?: string | null;
  endereco?: string | null;
  cidade?: string | null;
  pais?: string | null;
  linkedin?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  fonte?: string | null;
  fonte_data?: string | null;
  notas?: string | null;
}

function Campo({
  nome,
  rotulo,
  v,
  tipo = 'text',
  max,
  opcional = true,
}: {
  nome: string;
  rotulo: string;
  v?: string | number | null;
  tipo?: string;
  max?: number;
  opcional?: boolean;
}) {
  return (
    <label className="grid gap-1">
      <span>
        {rotulo} {opcional ? <span className="text-xs text-[color:var(--muted)]">opcional</span> : null}
      </span>
      <input name={nome} type={tipo} required={!opcional} maxLength={max} defaultValue={v ?? ''} className={campo} />
    </label>
  );
}

/** Os campos de uma organização, para criar e editar. Sem estado: o servidor valida. */
export function CamposOrganizacao({ v = {} }: { v?: ValoresOrganizacao }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Campo nome="nome" rotulo="Nome" v={v.nome} max={200} opcional={false} />
      <Campo nome="website" rotulo="Website" v={v.website} max={300} />
      <Campo nome="telefone" rotulo="Telefone" v={v.telefone} tipo="tel" max={60} />
      <Campo nome="email" rotulo="E-mail geral" v={v.email} tipo="email" max={254} />
      <Campo nome="colaboradores" rotulo="Nº de colaboradores" v={v.colaboradores} tipo="number" />
      <Campo nome="setor" rotulo="Setor" v={v.setor} max={80} />
      <Campo nome="endereco" rotulo="Morada" v={v.endereco} max={300} />
      <Campo nome="cidade" rotulo="Cidade" v={v.cidade} max={80} />
      <Campo nome="pais" rotulo="País (2 letras)" v={v.pais ?? 'mz'} max={2} />
      <Campo nome="linkedin" rotulo="LinkedIn" v={v.linkedin} max={300} />
      <Campo nome="facebook" rotulo="Facebook" v={v.facebook} max={300} />
      <Campo nome="instagram" rotulo="Instagram" v={v.instagram} max={300} />
      <Campo nome="fonte" rotulo="Fonte (de onde veio)" v={v.fonte} max={300} />
      <Campo nome="fonte_data" rotulo="Data da fonte" v={v.fonte_data} tipo="date" />
      <label className="grid gap-1 sm:col-span-2">
        <span>
          Notas <span className="text-xs text-[color:var(--muted)]">opcional</span>
        </span>
        <textarea name="notas" maxLength={2000} rows={3} defaultValue={v.notas ?? ''} className={`${campo} py-2`} />
      </label>
    </div>
  );
}
