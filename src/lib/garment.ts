/** 옷 종류·두께 → 그릴 모양 (아이콘과 마네킹이 같은 규칙을 쓴다) */
import { COLOR_INFO } from './color';
import type { ClothingItem } from './types';

export type Shape =
  | 'short-sleeve' | 'long-sleeve' | 'knit'
  | 'shorts' | 'pants'
  | 'jacket' | 'coat' | 'padding'
  | 'shoes' | 'cap';

export function shapeOf(item: ClothingItem): Shape {
  switch (item.category) {
    case 'top':
      return item.warmth <= 1 ? 'short-sleeve' : item.warmth >= 4 ? 'knit' : 'long-sleeve';
    case 'bottom':
      return item.warmth <= 1 ? 'shorts' : 'pants';
    case 'outer':
      return item.warmth >= 5 ? 'padding' : item.warmth >= 4 ? 'coat' : 'jacket';
    case 'shoes':
      return 'shoes';
    case 'accessory':
      return 'cap';
  }
}

const SHAPE_LABEL: Record<Shape, string> = {
  'short-sleeve': '반팔',
  'long-sleeve': '긴팔',
  knit: '긴팔',
  shorts: '반바지',
  pants: '긴바지',
  jacket: '자켓',
  coat: '코트',
  padding: '패딩',
  shoes: '신발',
  cap: '모자',
};

export function shapeLabel(item: ClothingItem): string {
  return SHAPE_LABEL[shapeOf(item)];
}

/** 사진이 있으면 SVG pattern을, 없으면 옷 색을 칠한다 */
export function fillFor(item: ClothingItem, patternId: string): string {
  return item.photo ? `url(#${patternId})` : COLOR_INFO[item.color].hex;
}

/** SVG id로 쓸 수 있게 */
export function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '');
}
