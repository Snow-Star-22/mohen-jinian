/**
 * Resolves a root-relative public asset path against Vite's configured BASE_URL
 * so both root domains (/) and GitHub Pages subpaths (/mohen-jinian/) work seamlessly.
 */
export function resolveAssetUrl(path: string): string {
  if (!path || /^(https?:|data:)/.test(path)) return path;
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${path.replace(/^\//, '')}`;
}
