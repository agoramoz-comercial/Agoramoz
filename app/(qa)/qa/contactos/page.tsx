import { notFound } from 'next/navigation';
import { ApagarContacto } from '@/components/admin/contactos/ApagarContacto';
import { GerirContactos } from '@/components/admin/contactos/GerirContactos';

export const dynamic = 'force-dynamic';

/** Pré-visualização das acções de contactos (criar, importar, apagar). */
export default function QaContactos() {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV !== undefined) notFound();
  return (
    <div data-surface="light" className="min-h-screen bg-[color:var(--surface)] p-4 text-[color:var(--on-surface)]">
      <GerirContactos />
      <div className="max-w-sm">
        <ApagarContacto id="00000000-0000-0000-0000-000000000000" oportunidades={2} />
      </div>
    </div>
  );
}
