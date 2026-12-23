import { FormProduto } from '@/components/admin/loja/FormProduto';
import { AdminHeading } from '@/components/admin/primitives';
import { requireRole } from '@/lib/auth/session';

export const metadata = { title: 'Novo produto' };

export default async function NovoProdutoPage() {
  await requireRole(['admin', 'comercial']);
  return (
    <>
      <AdminHeading
        titulo="Novo produto"
        descricao="Fica guardado fora da loja, para rever com calma. Quando estiver pronto, carregue em «Pôr na loja» e confirme o preço para ligar o pagamento. O endereço da página forma-se do nome e não muda depois."
      />
      <FormProduto inicial={{}} />
    </>
  );
}
