import { MOOD_PALETTES } from '../config/site';
import type { MoodPreset, OklchColor } from '../types/exhibition';

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function formatOklch(color: OklchColor): string {
  const l = color.l.toFixed(4);
  const c = color.c.toFixed(4);
  const h = (((color.h % 360) + 360) % 360).toFixed(2);
  return `oklch(${l} ${c} ${h})`;
}

export function getMoodOklchCss(preset: MoodPreset): string {
  return formatOklch(MOOD_PALETTES[preset].oklch);
}

/**
 * Shortest-arc hue interpolation in OKLCH space so transitions from warm Xuan
 * paper to celadon or dusk ink never turn muddy in the mid-tones.
 */
export function interpolateOklch(
  from: OklchColor,
  to: OklchColor,
  rawT: number,
): OklchColor {
  const t = clamp01(rawT);
  const l = from.l + (to.l - from.l) * t;
  const c = from.c + (to.c - from.c) * t;

  let deltaH = to.h - from.h;
  if (deltaH > 180) deltaH -= 360;
  if (deltaH < -180) deltaH += 360;
  const h = (((from.h + deltaH * t) % 360) + 360) % 360;

  return { l, c, h };
}

export function interpolateMoodCss(
  from: MoodPreset,
  to: MoodPreset,
  t: number,
): string {
  if (from === to) return getMoodOklchCss(from);
  return formatOklch(
    interpolateOklch(MOOD_PALETTES[from].oklch, MOOD_PALETTES[to].oklch, t),
  );
}
