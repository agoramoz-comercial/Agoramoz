import Image from 'next/image';
import fundo from '@/public/loja/fundo.webp';

/** Fundo fixo da loja: o gabinete (imagem de referência), escurecido para ler. */
export function Fundo() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Image src={fundo} alt="" fill priority sizes="100vw" placeholder="blur" className="object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/30 to-black/60" />
    </div>
  );
}
