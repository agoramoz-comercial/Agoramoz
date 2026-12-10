'use client';

import { useEffect } from 'react';

/**
 * MATRIX-62 — Regista o service worker do Made In Mindset (âmbito /matrix/).
 * Só em produção: em desenvolvimento um SW antigo esconde alterações.
 */
export function RegistarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/matrix-sw.js', { scope: '/matrix/' }).catch(() => {
      // Sem SW a aplicação funciona na mesma; só não tem página offline.
    });
  }, []);
  return null;
}
