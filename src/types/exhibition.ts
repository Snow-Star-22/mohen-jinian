export type BuiltinPoetId = 'li-bai' | 'su-shi' | 'mao-zedong';

export type MoodPreset =
  | 'warm-xuan'
  | 'mist-celadon'
  | 'ochre-autumn'
  | 'dusk-ink'
  | 'snow-ash';

export type SurfaceTone = 'light' | 'dark';
export type MaskStrength = 'subtle' | 'medium' | 'strong';
export type WritingMode = 'vertical' | 'horizontal';
export type AnnotationTab = 'allusions' | 'translation' | 'appreciation';
export type ScrollMode = 'desktop-horizontal' | 'mobile-vertical';

export interface OklchColor {
  l: number;
  c: number;
  h: number;
}

export interface MoodPaletteConfig {
  id: MoodPreset;
  label: string;
  hex: string;
  oklch: OklchColor;
  description: string;
}

export interface SealMark {
  text: string;
  style: 'zhuwen' | 'baiwen';
  shape?: 'square' | 'rectangle';
}

export interface LifeEvent {
  id: string;
  year: number;
  dateLabel: string;
  eraLabel?: string;
  ageLabel: string;
  location: string;
  shortTag: string;
  title: string;
  summary: string;
  narrative: string[];
  quote?: string;
  historicalNote?: string;
}

export interface PoemAnnotation {
  id: string;
  term: string;
  stanzaIndex: number;
  lineIndex: number;
  occurrence?: number;
  reading?: string;
  explanation: string;
}

export interface BackdropAssetEntry {
  src: string;
  lqip: string;
  dominantColor: string;
  width: number;
  height: number;
  bytes: number;
}

export interface PoemBackdrop {
  src: string;
  alt: string;
  lqip: string;
  dominantColor: string;
  surfaceTone: SurfaceTone;
  maskStrength?: MaskStrength;
  focalPoint?: string;
}

export interface PoemWork {
  id: string;
  title: string;
  subtitle?: string;
  form: string;
  composedAt: string;
  preface?: string;
  excerptLine: string;
  stanzas: string[][];
  annotations: PoemAnnotation[];
  translation: string[];
  appreciation: string[];
  backdrop: PoemBackdrop;
  colophonSeal?: SealMark;
}

export interface TimelineNode {
  id: string;
  order: number;
  mood: MoodPreset;
  event: LifeEvent;
  poem: PoemWork;
}

export interface PoetRecord {
  id: string;
  name: string;
  courtesyName: string;
  dynasty: string;
  lifespan: string;
  epithet: string;
  shortBio: string;
  signatureQuote: string;
  scrollPrologue: string;
  seal: SealMark;
  defaultMood: MoodPreset;
  nodes: TimelineNode[];
}

export interface TimelineOutletContext {
  poet: PoetRecord;
  focusTimelineNode: (poemId: string, behavior?: ScrollBehavior) => void;
}
