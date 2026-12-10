import type { Metadata } from 'next';
import { RegistarSW } from '@/components/matrix/app/RegistarSW';

/** MATRIX-61 — Tudo em /matrix/… (contas e aplicação) usa o manifesto do Made In Mindset. */
export const metadata: Metadata = {
  manifest: '/matrix/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Mindset', statusBarStyle: 'black' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RegistarSW />
    </>
  );
}
