/**
 * 추천 코디를 마네킹에 입혀 그린다 (SVG, 외부 API 없음).
 * 옷의 종류·두께로 모양(반팔/긴팔, 반바지/긴바지, 자켓/코트/패딩)을 정하고
 * 옷 색을 칠한다. 등록한 사진이 있으면 그 사진을 옷 모양 안에 채운다.
 */
import { useId } from 'react';
import { fillFor, safeId, shapeLabel, shapeOf } from '../lib/garment';
import type { ClothingItem } from '../lib/types';

type Pt = [number, number];

const SKIN = '#efcfb0';
const SKIN_LINE = '#d9b08c';
const HAIR = '#3a2e28';
const W = 200;

const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [W - x, y]);
const poly = (pts: Pt[]) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')} Z`;
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// 왼팔 (화면 왼쪽): 어깨 바깥·안쪽 → 손목 바깥·안쪽
const ARM_OUT_TOP: Pt = [64, 82];
const ARM_OUT_END: Pt = [47, 204];
const ARM_IN_TOP: Pt = [77, 92];
const ARM_IN_END: Pt = [61, 206];

/** 소매: 어깨부터 팔 길이의 t만큼, pad만큼 두껍게 */
function sleeve(t: number, pad: number): Pt[] {
  const out = lerp(ARM_OUT_TOP, ARM_OUT_END, t);
  const inn = lerp(ARM_IN_TOP, ARM_IN_END, t);
  return [[ARM_OUT_TOP[0] - pad, ARM_OUT_TOP[1] - pad], [ARM_IN_TOP[0] + pad, ARM_IN_TOP[1]], [inn[0] + pad, inn[1]], [out[0] - pad, out[1]]];
}

const stroke = { stroke: '#00000030', strokeWidth: 1.5, strokeLinejoin: 'round' as const };

function Pattern({ id, photo }: { id: string; photo: string }) {
  return (
    <pattern id={id} patternContentUnits="objectBoundingBox" width="1" height="1">
      <image href={photo} width="1" height="1" preserveAspectRatio="xMidYMid slice" />
    </pattern>
  );
}

function Body() {
  const armL: Pt[] = [ARM_OUT_TOP, ARM_IN_TOP, ARM_IN_END, ARM_OUT_END];
  const legL: Pt[] = [[70, 200], [99, 200], [97, 362], [74, 362]];
  return (
    <g data-part="body" fill={SKIN} stroke={SKIN_LINE} strokeWidth="1.2">
      <path d={poly(armL)} />
      <path d={poly(mirror(armL))} />
      <path d={poly(legL)} />
      <path d={poly(mirror(legL))} />
      <path d={poly([[64, 80], [136, 80], [132, 206], [68, 206]])} />
      <rect x="92" y="58" width="16" height="24" rx="4" />
      <circle cx="100" cy="40" r="23" />
      <path d="M77 38 Q77 14 100 14 Q123 14 123 38 Q116 26 100 26 Q84 26 77 38 Z" fill={HAIR} stroke="none" />
    </g>
  );
}

function Top({ item, fill }: { item: ClothingItem; fill: string }) {
  const shape = shapeOf(item);
  const long = shape !== 'short-sleeve';
  const s = sleeve(long ? 0.97 : 0.32, 3);
  const torso: Pt[] = [[62, 78], [88, 74], [100, 84], [112, 74], [138, 78], [135, 210], [65, 210]];
  return (
    <g data-part="top" data-sleeve={long ? 'long' : 'short'}>
      <path d={poly(s)} fill={fill} {...stroke} />
      <path d={poly(mirror(s))} fill={fill} {...stroke} />
      <path d={poly(torso)} fill={fill} {...stroke} />
      {shape === 'knit' && <path d="M66 200 L134 200 M88 76 Q100 92 112 76" fill="none" stroke="#ffffff55" strokeWidth="2" />}
    </g>
  );
}

function Bottom({ item, fill }: { item: ClothingItem; fill: string }) {
  const shorts = shapeOf(item) === 'shorts';
  const end = shorts ? 264 : 358;
  const pts: Pt[] = [[66, 198], [134, 198], [shorts ? 134 : 130, end], [103, end], [100, 236], [97, end], [shorts ? 66 : 70, end]];
  return (
    <g data-part="bottom" data-length={shorts ? 'short' : 'long'}>
      <path d={poly(pts)} fill={fill} {...stroke} />
    </g>
  );
}

function Outer({ item, fill }: { item: ClothingItem; fill: string }) {
  const shape = shapeOf(item);
  const long = shape !== 'jacket';
  const pad = shape === 'padding' ? 9 : 5;
  const end = long ? 300 : 224;
  const s = sleeve(1, pad);
  const panel: Pt[] = [[60 - pad, 76 - pad / 2], [90, 74], [86, 150], [88, end], [58 - pad, end]];
  return (
    <g data-part="outer" data-length={long ? 'long' : 'short'}>
      <path d={poly(s)} fill={fill} {...stroke} />
      <path d={poly(mirror(s))} fill={fill} {...stroke} />
      <path d={poly(panel)} fill={fill} {...stroke} />
      <path d={poly(mirror(panel))} fill={fill} {...stroke} />
      {shape === 'padding' && (
        <path
          d={[130, 170, 215, 260].map((y) => `M${52 - pad} ${y} L97 ${y} M103 ${y} L${148 + pad} ${y}`).join(' ')}
          stroke="#ffffff44"
          strokeWidth="2"
        />
      )}
    </g>
  );
}

function Shoes({ fill }: { fill: string }) {
  const l: Pt[] = [[72, 354], [98, 354], [99, 372], [60, 374], [62, 364]];
  return (
    <g data-part="shoes">
      <path d={poly(l)} fill={fill} {...stroke} />
      <path d={poly(mirror(l))} fill={fill} {...stroke} />
    </g>
  );
}

function Cap({ fill }: { fill: string }) {
  return (
    <g data-part="accessory">
      <path d="M76 32 Q76 10 100 10 Q124 10 124 32 Z" fill={fill} {...stroke} />
      <path d="M70 31 L130 31 L134 37 L70 37 Z" fill={fill} {...stroke} />
    </g>
  );
}

export function OutfitAvatar({ items, height = 260 }: { items: ClothingItem[]; height?: number }) {
  const uid = safeId(useId());
  const pick = (c: ClothingItem['category']) => items.find((i) => i.category === c);
  const top = pick('top');
  const bottom = pick('bottom');
  const outer = pick('outer');
  const shoes = pick('shoes');
  const acc = pick('accessory');
  const pid = (i: ClothingItem) => `${uid}-${safeId(i.id)}`;

  const label = `추천 코디를 입은 모습: ${items.map((i) => `${i.name}(${shapeLabel(i)})`).join(', ')}`;

  return (
    <svg viewBox="0 0 200 380" height={height} width={(height * 200) / 380} role="img" aria-label={label} className="avatar">
      <defs>
        {items.filter((i) => i.photo).map((i) => <Pattern key={i.id} id={pid(i)} photo={i.photo!} />)}
      </defs>
      <ellipse cx="100" cy="374" rx="60" ry="5" fill="#00000012" />
      <Body />
      {bottom && <Bottom item={bottom} fill={fillFor(bottom, pid(bottom))} />}
      {top && <Top item={top} fill={fillFor(top, pid(top))} />}
      {outer && <Outer item={outer} fill={fillFor(outer, pid(outer))} />}
      {shoes && <Shoes fill={fillFor(shoes, pid(shoes))} />}
      {acc && <Cap fill={fillFor(acc, pid(acc))} />}
      <g data-part="hands" fill={SKIN} stroke={SKIN_LINE} strokeWidth="1.2">
        <circle cx="53" cy="214" r="8" />
        <circle cx="147" cy="214" r="8" />
      </g>
    </svg>
  );
}
