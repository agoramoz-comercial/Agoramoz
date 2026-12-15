import { AdminHeading } from '@/components/admin/primitives';
import { CriadorSkills } from '@/components/admin/skills/CriadorSkills';
import { requireStaff } from '@/lib/auth/session';

export const metadata = { title: 'Criador de skills' };

/** SKL-01 — Criar skills de nível 1, 2 ou 3 para todas as plataformas de agentes. */
export default async function SkillsPage() {
  await requireStaff();
  return (
    <>
      <AdminHeading
        titulo="Criador de skills"
        descricao="Uma especificação, todas as plataformas: Claude, Cursor, Copilot, Windsurf, AGENTS.md, Lovable e Base44. Nível 1 = quando usar; nível 2 = como fazer; nível 3 = com referências, scripts e modelos. Tudo é gerado no seu browser; o rascunho fica guardado neste dispositivo."
      />
      <CriadorSkills />
    </>
  );
}
