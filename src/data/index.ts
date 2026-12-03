import type { PoetRecord, TimelineNode } from '../types/exhibition';
import { LI_BAI } from './poets/li-bai';
import { SU_SHI } from './poets/su-shi';
import { MAO_ZEDONG } from './poets/mao-zedong';

export const POETS: readonly PoetRecord[] = [LI_BAI, SU_SHI, MAO_ZEDONG];

export function getPoetById(poetId: string | undefined): PoetRecord | undefined {
  if (!poetId) return undefined;
  return POETS.find((poet) => poet.id === poetId);
}

export function getNextPoet(poetId: string): PoetRecord {
  const idx = POETS.findIndex((poet) => poet.id === poetId);
  if (idx < 0) return POETS[0];
  return POETS[(idx + 1) % POETS.length];
}

export function getNodeByPoemId(
  poetId: string | undefined,
  poemId: string | undefined,
): { poet: PoetRecord; node: TimelineNode; index: number } | undefined {
  const poet = getPoetById(poetId);
  if (!poet || !poemId) return undefined;
  const index = poet.nodes.findIndex((node) => node.poem.id === poemId);
  if (index < 0) return undefined;
  return { poet, node: poet.nodes[index], index };
}

export function getAdjacentNodes(
  poetId: string,
  poemId: string,
): { prev: TimelineNode | null; next: TimelineNode | null } {
  const match = getNodeByPoemId(poetId, poemId);
  if (!match) return { prev: null, next: null };
  const { poet, index } = match;
  return {
    prev: index > 0 ? poet.nodes[index - 1] : null,
    next: index < poet.nodes.length - 1 ? poet.nodes[index + 1] : null,
  };
}

export function getAllPoemRoutes(): Array<{ poetId: string; poemId: string }> {
  return POETS.flatMap((poet) =>
    poet.nodes.map((node) => ({ poetId: poet.id, poemId: node.poem.id })),
  );
}
