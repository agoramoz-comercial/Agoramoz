'use client';

import { useEffect } from 'react';

/**
 * IDIOMA-AUTO-05 — O `<html lang>` vem do layout-raiz (sempre `pt`). Nas páginas
 * noutra língua acerta-se no navegador, para o tradutor do Chrome não oferecer
 * «traduzir do português» numa página já em inglês e para os leitores de ecrã.
 */
export function LinguaDoDocumento({ lang, dir }: { lang: string; dir: 'ltr' | 'rtl' }) {
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = dir;
  }, [lang, dir]);
  return null;
}
