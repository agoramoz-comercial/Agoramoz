import { Bot, Target, Workflow } from 'lucide-react';
import { porNivel, type PlanoOrquestra } from '@/lib/orquestra/plano';

const LARG = 200;
const ALT = 76;
const PASSO_X = 250;

/**
 * ORQ-CANVAS-01 — O plano como fluxo (à maneira do n8n): objectivo → líder →
 * subagentes por nível → automações. Só leitura: mostra quem depende de quem.
 */
export function CanvasOrquestra({ plano }: { plano: PlanoOrquestra }) {
  const colunas = porNivel(plano.subagentes);
  const comAuto = plano.subagentes.filter((s) => s.automacao);
  // Com automações, cada subagente leva a sua automação logo por baixo.
  const PASSO_Y = comAuto.length ? 200 : 110;
  const alturaMax = Math.max(...colunas.map((c) => c.length), 1);
  const altura = Math.max(alturaMax * PASSO_Y + 60, 260);
  const pos = new Map<string, { x: number; y: number }>();
  const centro = (n: number, i: number) => altura / 2 - ((n - 1) * PASSO_Y) / 2 + i * PASSO_Y - (comAuto.length ? 45 : 0);
  pos.set('obj', { x: 20, y: altura / 2 });
  pos.set('lider', { x: 20 + PASSO_X, y: altura / 2 });
  colunas.forEach((c, ci) => c.forEach((s, i) => pos.set(s.id, { x: 20 + PASSO_X * (ci + 2), y: centro(c.length, i) })));
  for (const s of comAuto) {
    const p = pos.get(s.id)!;
    pos.set(`auto-${s.id}`, { x: p.x, y: p.y + ALT + 18 });
  }
  const largura = 20 + PASSO_X * (colunas.length + 1) + LARG + 20;

  const arestas: { de: string; para: string; tracejada?: boolean }[] = [{ de: 'obj', para: 'lider' }];
  for (const s of plano.subagentes) {
    if (s.depende.length) for (const d of s.depende) arestas.push({ de: d, para: s.id });
    else arestas.push({ de: 'lider', para: s.id });
    if (s.automacao) arestas.push({ de: s.id, para: `auto-${s.id}`, tracejada: true });
  }
  const caminho = (de: string, para: string) => {
    const a = pos.get(de)!;
    const b = pos.get(para)!;
    if (para.startsWith('auto-')) return `M${a.x + LARG / 2} ${a.y + ALT / 2} L${b.x + LARG / 2} ${b.y - ALT / 2}`;
    const x1 = a.x + LARG;
    const x2 = b.x;
    const meio = (x1 + x2) / 2;
    return `M${x1} ${a.y} C${meio} ${a.y} ${meio} ${b.y} ${x2} ${b.y}`;
  };

  const no = ({ id, icone, titulo, sub, destaque }: { id: string; icone: React.ReactNode; titulo: string; sub: string; destaque?: boolean }) => {
    const p = pos.get(id)!;
    return (
      <div
        key={id}
        className="absolute flex items-center gap-3 rounded-2xl border px-3 text-white"
        style={{
          left: p.x,
          top: p.y - ALT / 2,
          width: LARG,
          height: ALT,
          background: '#1c1c1b',
          borderColor: destaque ? '#DDF247' : '#3a3a38',
        }}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#2a2a28]">{icone}</span>
        <span className="min-w-0">
          <span className="block truncate text-[13px]">{titulo}</span>
          <span className="block truncate text-[10px] text-white/50">{sub}</span>
        </span>
      </div>
    );
  };

  return (
    <section aria-labelledby="titulo-canvas" className="mt-10">
      <h2 id="titulo-canvas" className="text-xl tracking-[-0.02em] text-[#0b0a09]">
        Fluxo da orquestra
      </h2>
      <div
        className="mt-4 overflow-x-auto rounded-[28px] p-4"
        style={{
          background: '#121211',
          backgroundImage: 'radial-gradient(#ffffff1a 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        <div className="relative" style={{ width: largura, height: altura }}>
          <svg aria-hidden className="absolute inset-0" width={largura} height={altura}>
            {arestas.map((a) => (
              <path
                key={`${a.de}-${a.para}`}
                d={caminho(a.de, a.para)}
                fill="none"
                stroke={a.tracejada ? '#8f8f8a' : '#d8d8d2'}
                strokeWidth={1.4}
                strokeDasharray={a.tracejada ? '4 5' : undefined}
              />
            ))}
          </svg>
          {no({
            id: 'obj',
            icone: <Target className="size-4 text-[#ff8a65]" />,
            titulo: 'Objectivo',
            sub: plano.objectivo,
          })}
          {no({
            id: 'lider',
            icone: <Bot className="size-4" />,
            titulo: `Líder ${plano.lider.id}`,
            sub: plano.lider.papel,
            destaque: true,
          })}
          {plano.subagentes.map((s) =>
            no({
              id: s.id,
              icone: <Bot className="size-4 text-[#9db8ff]" />,
              titulo: `${s.id} · ${s.nome}`,
              sub: `${s.agente} · ${s.papel}`,
            }),
          )}
          {comAuto.map((s) =>
            no({
              id: `auto-${s.id}`,
              icone: <Workflow className="size-4 text-[#DDF247]" />,
              titulo: s.automacao!.nome,
              sub: s.aprovacao ? 'n8n · aprovação humana' : 'n8n · só leitura',
            }),
          )}
        </div>
      </div>
    </section>
  );
}
