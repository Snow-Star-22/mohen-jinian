import { forwardRef, type CSSProperties, type ReactNode } from 'react';
import type { MoodPreset } from '../types/exhibition';
import { getMoodOklchCss } from '../utils/oklch';

interface PaperCanvasProps {
  mood?: MoodPreset;
  bgPaperOverride?: string;
  instantMood?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Root Xuan-paper canvas carrying dynamic --bg-paper OKLCH transitions and an
 * ultra-lightweight inline SVG feTurbulence micro-grain overlay.
 */
export const PaperCanvas = forwardRef<HTMLDivElement, PaperCanvasProps>(
  function PaperCanvas(
    { mood = 'warm-xuan', bgPaperOverride, instantMood = false, className = '', children },
    ref,
  ) {
    const bgCss = bgPaperOverride ?? getMoodOklchCss(mood);

    return (
      <div
        ref={ref}
        data-testid="paper-canvas"
        data-mood={mood}
        data-instant-mood={instantMood ? 'true' : 'false'}
        style={{ '--bg-paper': bgCss } as CSSProperties}
        className={`paper-canvas relative min-h-dvh w-full text-[var(--ink-primary)] ${className}`}
      >
        <div
          data-testid="paper-texture"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.038]"
        >
          <svg
            className="h-full w-full"
            xmlns="http://www.w3.org/2000/svg"
            preserveAspectRatio="none"
          >
            <filter id="xuan-paper-grain">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.78"
                numOctaves="3"
                stitchTiles="stitch"
              />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter="url(#xuan-paper-grain)" />
          </svg>
        </div>

        <div className="relative z-10 min-h-dvh w-full">{children}</div>
      </div>
    );
  },
);
