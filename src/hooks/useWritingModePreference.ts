import { useCallback, useState } from 'react';
import { SITE_CONFIG } from '../config/site';
import type { WritingMode } from '../types/exhibition';

function readSavedDesktopMode(): WritingMode {
  if (typeof window === 'undefined') return 'vertical';
  try {
    const raw = window.localStorage.getItem(SITE_CONFIG.storageKeys.writingMode);
    if (raw === 'vertical' || raw === 'horizontal') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
  return 'vertical';
}

function saveDesktopMode(mode: WritingMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SITE_CONFIG.storageKeys.writingMode, mode);
  } catch {
    // Ignore quota/security errors
  }
}

export function useWritingModePreference(isDesktopViewport: boolean) {
  const [desktopMode, setDesktopMode] = useState<WritingMode>(readSavedDesktopMode);

  // Mobile always clamps to horizontal WITHOUT overwriting desktop preference
  const writingMode: WritingMode = isDesktopViewport ? desktopMode : 'horizontal';

  const setWritingMode = useCallback((next: WritingMode) => {
    setDesktopMode(next);
    saveDesktopMode(next);
  }, []);

  const toggleWritingMode = useCallback(() => {
    setDesktopMode((prev) => {
      const next: WritingMode = prev === 'vertical' ? 'horizontal' : 'vertical';
      saveDesktopMode(next);
      return next;
    });
  }, []);

  return {
    writingMode,
    desktopPreference: desktopMode,
    setWritingMode,
    toggleWritingMode,
  };
}
