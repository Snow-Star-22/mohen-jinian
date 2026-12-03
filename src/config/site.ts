import type { MoodPaletteConfig, MoodPreset } from '../types/exhibition';

export const SITE_CONFIG = {
  title: '墨痕纪年',
  subtitle: '山河诗卷 · 三位诗人的一生与三十首诗',
  description:
    '极简中式美学数字策展网站：沿李白、苏轼、毛泽东的人生时间轴展开三十首代表诗词。',
  storageKeys: {
    writingMode: 'mohen:writing-mode',
  },
  breakpoints: {
    desktopMinWidthPx: 768,
    dragThresholdPx: 6,
  },
} as const;

export const MOOD_PALETTES: Record<MoodPreset, MoodPaletteConfig> = {
  'warm-xuan': {
    id: 'warm-xuan',
    label: '暖宣',
    hex: '#F5F0E6',
    oklch: { l: 0.9563, c: 0.0143, h: 84.58 },
    description: '温润明朗、盛年意气与山水清欢',
  },
  'mist-celadon': {
    id: 'mist-celadon',
    label: '烟青',
    hex: '#E8ECE8',
    oklch: { l: 0.9389, c: 0.0068, h: 145.52 },
    description: '江南烟雨、沧海月明与超然澄澈',
  },
  'ochre-autumn': {
    id: 'ochre-autumn',
    label: '霜赭',
    hex: '#EFE8DC',
    oklch: { l: 0.9332, c: 0.0177, h: 81.33 },
    description: '秋风霜林、行路苍茫与雄浑壮阔',
  },
  'dusk-ink': {
    id: 'dusk-ink',
    label: '暮墨',
    hex: '#E2E4E6',
    oklch: { l: 0.9179, c: 0.0035, h: 247.86 },
    description: '孤夜沉思、苍山残阳与风雷激荡',
  },
  'snow-ash': {
    id: 'snow-ash',
    label: '寒灰',
    hex: '#ECEEEB',
    oklch: { l: 0.9467, c: 0.0045, h: 134.85 },
    description: '独坐孤云、雪原沧海与岁寒孤梅',
  },
};
