import { createSessionClient } from '@/lib/auth/client';
import { currentSession, podeEscrever } from '@/lib/auth/session';
import { csvOrganizacoes, type OrganizacaoExportada } from '@/lib/crm/csv';
import { entregarComAuditoria, recusarPedido, texto } from '@/lib/crm/exportar';

/**
 * As organizações em CSV, com o decisor e o influenciador na mesma linha — o
 * mesmo formato que a importação aceita (o ficheiro volta a entrar).
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAGINA = 1000;
const TECTO = 20_000;

interface Pessoa {
  name: string;
  email: string | null;
  phone: string | null;
  role: string | null;
  linkedin: string | null;
  papel: string | null;
}
interface Linha {
  id: string;
  name: string;
  website: string | null;
  telefone: string | null;
  email_geral: string | null;
  colaboradores: number | null;
  sector: string | null;
  endereco: string | null;
  cidade: string | null;
  country_code: string | null;
  redes: Record<string, string> | null;
  fonte: string | null;
  fonte_data: string | null;
  notas: string | null;
  created_at: string;
  contacts: Pessoa[] | null;
}

export async function GET(pedido: Request) {
  const sessao = await currentSession();
  if (!sessao) return texto(404, 'Não encontrado.');
  if (!podeEscrever(sessao.papel)) return texto(403, 'O seu papel não permite exportar.');
  const recusa = recusarPedido(pedido, sessao.userId);
  if (recusa) return recusa;
  const sb = await createSessionClient();

  const todas: Linha[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await sb
      .from('organisations')
      .select(
        'id, name, website, telefone, email_geral, colaboradores, sector, endereco, cidade, country_code, redes, fonte, fonte_data, notas, created_at, contacts(name, email, phone, role, linkedin, papel)',
      )
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(de, de + PAGINA - 1);
    if (error) return error.code === '42703' ? texto(409, 'Falta aplicar a migração 0029.') : texto(503, 'Não foi possível ler as organizações.');
    const pagina = (data ?? []) as unknown as Linha[];
    todas.push(...pagina);
    if (pagina.length === 0) break;
    if (todas.length > TECTO) return texto(413, `Mais de ${TECTO} organizações.`);
  }

  const pessoa = (l: Linha, papel: string) => {
    const p = (l.contacts ?? []).find((c) => c.papel === papel);
    return p ? { nome: p.name, cargo: p.role, email: p.email, telefone: p.phone, linkedin: p.linkedin } : null;
  };
  const itens: OrganizacaoExportada[] = todas.map((l) => ({
    id: l.id,
    nome: l.name,
    website: l.website,
    telefone: l.telefone,
    email: l.email_geral,
    colaboradores: l.colaboradores,
    setor: l.sector,
    endereco: l.endereco,
    cidade: l.cidade,
    pais: l.country_code,
    redes: l.redes ?? {},
    decisor: pessoa(l, 'decisor'),
    influenciador: pessoa(l, 'influenciador'),
    pessoas: (l.contacts ?? []).length,
    fonte: l.fonte,
    fonteData: l.fonte_data,
    notas: l.notas,
    criado: l.created_at,
  }));
  return entregarComAuditoria(sb, 'organizacoes', itens.length, {}, csvOrganizacoes(itens));
}
