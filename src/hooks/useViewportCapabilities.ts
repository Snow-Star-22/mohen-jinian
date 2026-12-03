import { useEffect, useState } from 'react';
import { SITE_CONFIG } from '../config/site';
import type { ScrollMode } from '../types/exhibition';

export interface ViewportCapabilities {
  isDesktopViewport: boolean;
  isFinePointer: boolean;
  isDesktopHorizontal: boolean;
  scrollMode: ScrollMode;
}

function readCapabilities(): ViewportCapabilities {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return {
      isDesktopViewport: false,
      isFinePointer: false,
      isDesktopHorizontal: false,
      scrollMode: 'mobile-vertical',
    };
  }

  const isDesktopViewport = window.matchMedia(
    `(min-width: ${SITE_CONFIG.breakpoints.desktopMinWidthPx}px)`,
  ).matches;
  const isFinePointer = window.matchMedia('(pointer: fine)').matches;
  const isDesktopHorizontal = isDesktopViewport && isFinePointer;

  return {
    isDesktopViewport,
    isFinePointer,
    isDesktopHorizontal,
    scrollMode: isDesktopHorizontal ? 'desktop-horizontal' : 'mobile-vertical',
  };
}

export function useViewportCapabilities(): ViewportCapabilities {
  const [caps, setCaps] = useState<ViewportCapabilities>(readCapabilities);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const widthMql = window.matchMedia(
      `(min-width: ${SITE_CONFIG.breakpoints.desktopMinWidthPx}px)`,
    );
    const pointerMql = window.matchMedia('(pointer: fine)');

    const sync = () => {
      setCaps(readCapabilities());
    };

    sync();
    widthMql.addEventListener('change', sync);
    pointerMql.addEventListener('change', sync);
    window.addEventListener('resize', sync, { passive: true });

    return () => {
      widthMql.removeEventListener('change', sync);
      pointerMql.removeEventListener('change', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  return caps;
}
