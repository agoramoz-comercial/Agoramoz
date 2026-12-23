import { notFound } from 'next/navigation';
import { FormProduto } from '@/components/admin/loja/FormProduto';
import { AdminHeading } from '@/components/admin/primitives';
import { requireRole } from '@/lib/auth/session';
import { PAGOS_LIGADOS } from '@/lib/loja/rotas';
import { valoresDoProduto } from '@/lib/loja/conteudo';
import { produtoConhecido } from '@/lib/loja/produtos';

export const metadata = { title: 'Editar produto' };

export default async function EditarProdutoPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(['admin', 'comercial']);
  const p = await produtoConhecido((await params).id);
  if (!p) notFound();
  return (
    <>
      <AdminHeading
        titulo={p.nome}
        descricao={`${!PAGOS_LIGADOS ? 'A página pública está desligada.' : p.retirado ? 'Está fora da loja.' : 'Está no site: o que guardar aparece logo.'} O preço e os ficheiros mudam-se na página da Loja.`}
      />
      <FormProduto produto={{ id: p.id, revisao: p.revisao }} inicial={valoresDoProduto(p)} />
    </>
  );
}
