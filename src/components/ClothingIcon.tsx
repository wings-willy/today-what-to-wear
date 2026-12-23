import { useId } from 'react';
import { fillFor, safeId, shapeOf, type Shape } from '../lib/garment';
import type { ClothingItem } from '../lib/types';

const PATHS: Record<Shape, string[]> = {
  'short-sleeve': ['M20 10 L28 8 Q32 13 36 8 L44 10 L56 20 L49 28 L44 24 L44 56 L20 56 L20 24 L15 28 L8 20 Z'],
  'long-sleeve': ['M20 10 L28 8 Q32 13 36 8 L44 10 L54 18 L60 50 L52 52 L46 27 L44 56 L20 56 L18 27 L12 52 L4 50 L10 18 Z'],
  knit: [
    'M20 10 L28 8 Q32 14 36 8 L44 10 L54 18 L60 50 L52 52 L46 27 L44 56 L20 56 L18 27 L12 52 L4 50 L10 18 Z',
  ],
  pants: ['M18 8 L46 8 L50 58 L37 58 L32 22 L27 58 L14 58 Z'],
  shorts: ['M16 14 L48 14 L52 40 L36 42 L32 26 L28 42 L12 40 Z'],
  jacket: ['M21 8 L43 8 L54 16 L60 46 L52 48 L46 26 L45 48 L19 48 L18 26 L12 48 L4 46 L10 16 Z'],
  coat: ['M21 4 L43 4 L54 12 L60 46 L52 48 L46 24 L47 60 L17 60 L18 24 L12 48 L4 46 L10 12 Z'],
  padding: ['M20 4 L44 4 L56 12 L61 46 L52 48 L47 24 L48 60 L16 60 L17 24 L12 48 L3 46 L8 12 Z'],
  shoes: ['M6 38 L28 38 L33 45 L56 48 Q60 54 55 57 L6 57 Z'],
  cap: ['M14 38 Q14 14 32 14 Q50 14 50 38 Z', 'M8 37 L60 37 L60 42 L8 42 Z'],
};

/** 장식선 (니트 밑단, 아우터 앞트임, 패딩 누빔) */
const DETAILS: Partial<Record<Shape, string>> = {
  knit: 'M20 51 L44 51 M24 10 Q32 18 40 10',
  jacket: 'M32 10 L32 48 M27 8 L32 20 L37 8',
  coat: 'M32 6 L32 60 M27 4 L32 18 L37 4',
  padding: 'M32 6 L32 60 M17 20 L47 20 M17 32 L47 32 M17 44 L48 44',
  shoes: 'M8 51 L56 51',
};

/** 사진이 없을 때 쓰는 옷 아이콘: 종류·두께에 맞는 모양에 옷 색을 칠한다 */
export function ClothingIcon({ item, size = 64 }: { item: ClothingItem; size?: number }) {
  const pid = `p${safeId(useId())}`;
  const shape = shapeOf(item);
  const fill = fillFor(item, pid);
  const light = item.color === 'white' || item.color === 'beige' || item.color === 'yellow';
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} data-shape={shape} aria-hidden="true" className="clothing-icon">
      {item.photo && (
        <defs>
          <pattern id={pid} patternContentUnits="objectBoundingBox" width="1" height="1">
            <image href={item.photo} width="1" height="1" preserveAspectRatio="xMidYMid slice" />
          </pattern>
        </defs>
      )}
      {PATHS[shape].map((d) => (
        <path key={d} d={d} fill={fill} stroke={light ? '#00000055' : '#00000033'} strokeWidth="1.5" strokeLinejoin="round" />
      ))}
      {DETAILS[shape] && <path d={DETAILS[shape]} fill="none" stroke={light ? '#00000044' : '#ffffff55'} strokeWidth="1.5" />}
    </svg>
  );
}
