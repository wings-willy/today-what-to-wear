import type { ClothingItem } from './types';

type Seed = Pick<ClothingItem, 'name' | 'category' | 'color' | 'warmth' | 'formality'> & { waterproof?: boolean };

/** 처음 써 보는 사람을 위한 샘플 옷장 (사진 없이 색 견본으로 표시) */
const SEEDS: Seed[] = [
  { name: '흰 반팔 티', category: 'top', color: 'white', warmth: 1, formality: 2 },
  { name: '옥스포드 셔츠', category: 'top', color: 'skyblue', warmth: 2, formality: 4 },
  { name: '회색 맨투맨', category: 'top', color: 'gray', warmth: 3, formality: 2 },
  { name: '네이비 니트', category: 'top', color: 'navy', warmth: 4, formality: 3 },
  { name: '베이지 면바지', category: 'bottom', color: 'beige', warmth: 2, formality: 3 },
  { name: '청바지', category: 'bottom', color: 'denim', warmth: 3, formality: 2 },
  { name: '검정 슬랙스', category: 'bottom', color: 'black', warmth: 3, formality: 4 },
  { name: '반바지', category: 'bottom', color: 'khaki', warmth: 1, formality: 1 },
  { name: '가디건', category: 'outer', color: 'beige', warmth: 2, formality: 3 },
  { name: '트렌치 코트', category: 'outer', color: 'beige', warmth: 3, formality: 4, waterproof: true },
  { name: '울 코트', category: 'outer', color: 'black', warmth: 4, formality: 4 },
  { name: '롱패딩', category: 'outer', color: 'black', warmth: 5, formality: 2 },
  { name: '흰 운동화', category: 'shoes', color: 'white', warmth: 2, formality: 2 },
  { name: '갈색 구두', category: 'shoes', color: 'brown', warmth: 2, formality: 5 },
];

export function sampleItems(now = new Date()): ClothingItem[] {
  return SEEDS.map((s, i) => ({
    id: `sample-${i + 1}-${now.getTime()}`,
    waterproof: false,
    wearCount: 0,
    createdAt: now.toISOString(),
    ...s,
  }));
}
