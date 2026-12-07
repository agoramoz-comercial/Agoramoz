import { NextResponse } from 'next/server';
import { crmOperacional } from '@/lib/crm/activacao';
import { lerOportunidades } from '@/lib/crm/leitura';
import { followUpsDevidos } from '@/lib/crm/prioridade';
import { dbAdmin } from '@/lib/db/client';
import { recusaN8n } from '@/lib/orquestra/n8n-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * ORQ-API-02 — Os follow-ups devidos hoje, para a automação
 * `sequencia-follow-up` do n8n. **Sem dados pessoais:** o rascunho sai com
 * `{nome}` e `{empresa}` por preencher; os nomes só entram na consola, quando
 * uma pessoa aprova.
 */
export async function GET(req: Request) {
  const recusa = recusaN8n(req);
  if (recusa) return recusa;
  const sb = dbAdmin();
  if (!sb) return NextResponse.json({ erro: 'base por configurar' }, { status: 503 });
  const lido = await lerOportunidades(sb, {}, (await crmOperacional(sb)) === true);
  if (!lido) return NextResponse.json({ erro: 'leitura falhou' }, { status: 502 });
  const itens = followUpsDevidos(lido.itens, new Date()).map((f) => ({
    dealId: f.oportunidade.id,
    fase: f.oportunidade.stage,
    passo: f.indice + 1,
    total: f.total,
    canal: f.passo.canal,
    titulo: f.passo.titulo,
    atrasoDias: f.atraso,
    rascunhoModelo: f.passo.rascunho('{nome}', '{empresa}'),
  }));
  return NextResponse.json({ geradoEm: new Date().toISOString(), total: itens.length, itens });
}
