import { useCallback, useEffect } from 'react';
import type { PoemWork, TimelineNode } from '../types/exhibition';
import { resolveAssetUrl } from '../utils/assetUrl';

const preloadedSrcs = new Set<string>();

export function preloadImageSrc(src: string): void {
  if (typeof window === 'undefined' || !src) return;
  const resolved = resolveAssetUrl(src);
  if (preloadedSrcs.has(resolved)) return;
  preloadedSrcs.add(resolved);

  const img = new Image();
  img.decoding = 'async';
  img.src = resolved;

  if (typeof img.decode === 'function') {
    img.decode().catch(() => {
      // Silently ignore decode errors on aborted/offline navigations
    });
  }
}

export function useBackdropPreloader(
  nodes: readonly TimelineNode[],
  activeIndex: number,
) {
  const preloadPoem = useCallback((poem: PoemWork) => {
    preloadImageSrc(poem.backdrop.src);
  }, []);

  useEffect(() => {
    if (!nodes.length) return;
    const indices = [activeIndex, activeIndex - 1, activeIndex + 1].filter(
      (idx) => idx >= 0 && idx < nodes.length,
    );

    const run = () => {
      for (const idx of indices) {
        const node = nodes[idx];
        if (node) preloadImageSrc(node.poem.backdrop.src);
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(run, { timeout: 1200 });
      return () => {
        win.cancelIdleCallback?.(id);
      };
    }

    const timer = window.setTimeout(run, 180);
    return () => window.clearTimeout(timer);
  }, [nodes, activeIndex]);

  return { preloadPoem };
}
