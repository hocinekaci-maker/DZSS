'use client';

import katex from 'katex';
import { useMemo } from 'react';

interface MathTexProps {
  tex: string;
  block?: boolean;
  className?: string;
}

export function MathTex({ tex, block = false, className = '' }: MathTexProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: block,
        throwOnError: false,
      });
    } catch {
      return tex;
    }
  }, [tex, block]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
