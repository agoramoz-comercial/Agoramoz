'use client';

import { GerirLote } from '@/components/admin/registos/GerirLote';
import { gerirProduto } from '@/lib/admin/loja-actions';
import type { AccaoProduto } from '@/lib/admin/loja-gestao';

const ROTULOS: Record<AccaoProduto, string> = { retirar: 'Retirar da loja', repor: 'Pôr na loja', eliminar: 'Eliminar de vez' };
const EXPLICA: Record<AccaoProduto, string> = {
  retirar: 'Sai do site e deixa de se poder comprar. Quem já pagou continua a receber o que comprou. Pode voltar a pô-lo quando quiser.',
  repor: 'Fica visível no site, em português e em inglês, quando a página pública estiver ligada. O botão de pagamento só aparece com o preço confirmado.',
  eliminar: 'Apaga o produto, os textos e os ficheiros para sempre. Não há forma de desfazer.',
};
const UNIDADE = { um: 'produto', varios: 'produtos', genero: 'o' } as const;

export function GerirProduto({ id, nome, accoes }: { id: string; nome: string; accoes: readonly AccaoProduto[] }) {
  return (
    <GerirLote
      form={`gerir-${id}`}
      accoes={accoes}
      ids={[id]}
      campos={{}}
      unidade={UNIDADE}
      rotulos={ROTULOS}
      explica={EXPLICA}
      corpo={() => <p className="mt-3 text-sm font-medium">{nome}</p>}
      enviar={gerirProduto}
    />
  );
}
