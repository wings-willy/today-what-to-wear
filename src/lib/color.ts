import type { ColorName } from './types';

export const COLOR_INFO: Record<ColorName, { label: string; hex: string }> = {
  black: { label: '검정', hex: '#1f1f1f' },
  white: { label: '흰색', hex: '#f7f7f5' },
  gray: { label: '회색', hex: '#9a9a9a' },
  navy: { label: '네이비', hex: '#1f2a4d' },
  beige: { label: '베이지', hex: '#e3d3b4' },
  brown: { label: '브라운', hex: '#6b4423' },
  denim: { label: '데님', hex: '#4a6896' },
  khaki: { label: '카키', hex: '#7d7a4f' },
  red: { label: '빨강', hex: '#d33a32' },
  orange: { label: '주황', hex: '#ec8a2f' },
  yellow: { label: '노랑', hex: '#f2d33c' },
  green: { label: '초록', hex: '#2f8f4e' },
  skyblue: { label: '하늘', hex: '#8cc4ec' },
  blue: { label: '파랑', hex: '#2f5fd0' },
  purple: { label: '보라', hex: '#7d4bb0' },
  pink: { label: '분홍', hex: '#f29abf' },
};

export const COLOR_NAMES = Object.keys(COLOR_INFO) as ColorName[];

/** 어떤 색과도 잘 어울리는 기본색 */
const NEUTRALS: ReadonlySet<ColorName> = new Set<ColorName>([
  'black', 'white', 'gray', 'navy', 'beige', 'brown', 'denim', 'khaki',
]);

export function isNeutral(c: ColorName): boolean {
  return NEUTRALS.has(c);
}

/** 유채색의 색상환 각도 (조화 판단용) */
const HUE: Partial<Record<ColorName, number>> = {
  red: 0, orange: 30, yellow: 55, green: 130, skyblue: 200, blue: 225, purple: 275, pink: 330,
};

function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * 색 조합 점수.
 * 기본색 + 포인트 1색(3) > 기본색만(2) > 유채색 2개 조화(1) > 부조화(-2) > 유채색 3개 이상(-4)
 */
export function harmonyScore(colors: ColorName[]): number {
  const accents = [...new Set(colors.filter((c) => !isNeutral(c)))];
  if (accents.length === 0) return 2;
  if (accents.length === 1) return 3;
  if (accents.length === 2) {
    const a = HUE[accents[0]!] ?? 0;
    const b = HUE[accents[1]!] ?? 0;
    const d = hueDistance(a, b);
    // 비슷한 계열(유사색)이면 무난
    return d <= 60 ? 1 : -2;
  }
  return -4;
}

export function describeHarmony(colors: ColorName[]): string {
  const accents = [...new Set(colors.filter((c) => !isNeutral(c)))];
  const names = [...new Set(colors)].map((c) => COLOR_INFO[c].label).join(' + ');
  if (accents.length === 0) return `${names}, 기본색끼리라 실패 없는 조합이에요.`;
  if (accents.length === 1) return `${names}, ${COLOR_INFO[accents[0]!].label} 하나를 포인트로 둔 조합이에요.`;
  return `${names} 조합이에요.`;
}

// ── 사진에서 색 추출 (모델 없이 픽셀 통계) ─────────────
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return [h, s, l];
}

export function rgbToColorName(r: number, g: number, b: number): ColorName {
  const [h, s, l] = rgbToHsl(r, g, b);
  if (l < 0.13) return 'black';
  if (s < 0.12) {
    if (l > 0.85) return 'white';
    if (l < 0.2) return 'black';
    return 'gray';
  }
  if (l > 0.93) return 'white';
  // 파랑 계열: 네이비 / 데님 / 하늘 / 파랑
  if (h >= 195 && h < 255) {
    if (l < 0.3) return 'navy';
    if (s < 0.5 && l < 0.65) return 'denim';
    if (l > 0.65) return 'skyblue';
    return 'blue';
  }
  // 갈색·베이지 계열
  if (h >= 15 && h < 50) {
    if (l > 0.7 && s < 0.7) return 'beige';
    if (l < 0.45) return 'brown';
  }
  if (h >= 45 && h < 85 && s < 0.45 && l < 0.6) return 'khaki';
  if (h < 12 || h >= 345) return l > 0.7 ? 'pink' : 'red';
  if (h < 40) return 'orange';
  if (h < 70) return 'yellow';
  if (h < 170) return 'green';
  if (h < 195) return 'skyblue';
  if (h < 290) return 'purple';
  return 'pink';
}

/**
 * RGBA 픽셀에서 대표 색을 찾는다.
 * 옷 사진은 보통 가운데에 옷, 가장자리에 배경이 있으므로 가운데 60%만 본다.
 */
export function dominantColor(data: Uint8ClampedArray, width: number, height: number): ColorName {
  const counts = new Map<ColorName, number>();
  const x0 = Math.floor(width * 0.2);
  const x1 = Math.ceil(width * 0.8);
  const y0 = Math.floor(height * 0.2);
  const y1 = Math.ceil(height * 0.8);
  const step = Math.max(1, Math.floor(Math.min(width, height) / 60));
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const i = (y * width + x) * 4;
      if ((data[i + 3] ?? 0) < 128) continue;
      const name = rgbToColorName(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  let best: ColorName = 'gray';
  let bestCount = -1;
  for (const [name, n] of counts) {
    if (n > bestCount) {
      best = name;
      bestCount = n;
    }
  }
  return best;
}
