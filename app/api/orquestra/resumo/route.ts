import { NextResponse } from 'next/server';
import { crmOperacional } from '@/lib/crm/activacao';
import { lerOportunidades } from '@/lib/crm/leitura';
import { calcularMesa } from '@/lib/crm/mesa';
import { priorizar } from '@/lib/crm/prioridade';
import { dbAdmin } from '@/lib/db/client';
import { recusaN8n } from '@/lib/orquestra/n8n-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** ORQ-API-03 — Os números da mesa comercial para o relatório semanal. Só agregados, sem nomes. */
export async function GET(req: Request) {
  const recusa = recusaN8n(req);
  if (recusa) return recusa;
  const sb = dbAdmin();
  if (!sb) return NextResponse.json({ erro: 'base por configurar' }, { status: 503 });
  const lido = await lerOportunidades(sb, {}, (await crmOperacional(sb)) === true);
  if (!lido) return NextResponse.json({ erro: 'leitura falhou' }, { status: 502 });
  const agora = new Date();
  const mesa = calcularMesa(lido.itens, [], agora);
  const ranking = priorizar(lido.itens, [], agora);
  return NextResponse.json({
    geradoEm: agora.toISOString(),
    abertas: mesa.abertas,
    porFase: mesa.porFase,
    porMoeda: mesa.porMoeda,
    paradas: mesa.paradas.length,
    semValor: mesa.semValor,
    taxaGanho: mesa.taxaGanho,
    temperatura: {
      quentes: ranking.filter((r) => r.pontuacao.nivel === 'quente').length,
      mornos: ranking.filter((r) => r.pontuacao.nivel === 'morno').length,
      frios: ranking.filter((r) => r.pontuacao.nivel === 'frio').length,
    },
  });
}
