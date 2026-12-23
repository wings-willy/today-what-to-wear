/**
 * 추천 코디를 사람 모습의 마네킹에 입혀 그린다 (직접 그린 SVG, 외부 이미지·API 없음).
 *
 * - 몸: 성별·체형별 치수(목·어깨·가슴·허리·골반·팔·다리 굵기)로 윤곽점을 만들고 부드러운 곡선으로 잇는다
 * - 팔·다리: 중심선(2차 베지어)을 따라 굵기가 점점 가늘어지는 다각형
 * - 옷: 몸 윤곽을 조금 키운 같은 모양을 몸 위에 겹친다. 소매·바지 길이는 중심선의 비율로 자른다
 * - 입은 느낌: 바깥 윤곽선, 좌우 가장자리 음영, 팔꿈치·무릎·허리 주름선, 아우터 그림자
 * - 옷 색을 칠하고, 등록한 사진이 있으면 사진을 옷 모양 안에 채운다
 */
import { useId, type ReactNode } from 'react';
import { fillFor, safeId, shapeLabel, shapeOf } from '../lib/garment';
import { DEFAULT_AVATAR, type AvatarStyle, type ClothingItem, type SkirtSpec } from '../lib/types';

type Pt = [number, number];
const CX = 100;

// ── 기하 도우미 ─────────────────────────────────────
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const f = (n: number) => n.toFixed(1);

/** 점들을 지나는 부드러운 닫힌 곡선 (중점 2차 곡선 스무딩) */
function smooth(pts: Pt[]): string {
  const n = pts.length;
  const start = mid(pts[n - 1]!, pts[0]!);
  let d = `M${f(start[0])} ${f(start[1])}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const m = mid(p, pts[(i + 1) % n]!);
    d += ` Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`;
  }
  return `${d} Z`;
}

const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [2 * CX - x, y]);
/** 왼쪽 절반 윤곽 → 좌우 대칭 전체 윤곽 */
const sym = (left: Pt[]): Pt[] => [...left, ...mirror(left).reverse()];

function bez(a: Pt, c: Pt, b: Pt, t: number): Pt {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
}
function bezTan(a: Pt, c: Pt, b: Pt, t: number): Pt {
  const dx = 2 * (1 - t) * (c[0] - a[0]) + 2 * t * (b[0] - c[0]);
  const dy = 2 * (1 - t) * (c[1] - a[1]) + 2 * t * (b[1] - c[1]);
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

interface Limb {
  a: Pt;
  c: Pt;
  b: Pt;
  /** t(0~1)에서의 반지름 */
  w: (t: number) => number;
}

/** 팔·다리(또는 소매·바지 한쪽): 중심선을 따라 굵기가 변하는 다각형, tEnd까지 */
function limbShape(l: Limb, tEnd = 1, pad = 0, cap = true): Pt[] {
  const left: Pt[] = [];
  const right: Pt[] = [];
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const t = (tEnd * i) / N;
    const p = bez(l.a, l.c, l.b, t);
    const [tx, ty] = bezTan(l.a, l.c, l.b, t);
    const w = l.w(t) + pad;
    left.push([p[0] - ty * w, p[1] + tx * w]);
    right.push([p[0] + ty * w, p[1] - tx * w]);
  }
  const end = bez(l.a, l.c, l.b, tEnd);
  const [tx, ty] = bezTan(l.a, l.c, l.b, tEnd);
  const tip: Pt[] = cap ? [[end[0] + tx * (l.w(tEnd) + pad) * 0.6, end[1] + ty * (l.w(tEnd) + pad) * 0.6]] : [];
  return [...left, ...tip, ...right.reverse()];
}

/** y=endY에서 자른 윤곽 (위에서 아래로 가는 왼쪽 절반 점들) */
function cutAt(pts: Pt[], endY: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    if (p[1] <= endY) {
      out.push(p);
      continue;
    }
    const prev = pts[i - 1];
    if (prev) {
      const t = (endY - prev[1]) / (p[1] - prev[1]);
      out.push([prev[0] + (p[0] - prev[0]) * t, endY]);
    }
    break;
  }
  return out;
}

// ── 몸 치수 ─────────────────────────────────────────
const SKIN: Record<AvatarStyle['skin'], { fill: string; line: string }> = {
  light: { fill: '#f3d5bd', line: '#d6a98a' },
  medium: { fill: '#e0b48f', line: '#b98863' },
  deep: { fill: '#a8754f', line: '#7d5132' },
};
const HAIR = '#2f2622';
const OUTLINE = '#00000038';

interface Dims {
  neck: number; sh: number; chest: number; waist: number; hip: number; arm: number; thigh: number;
}

function dims(s: AvatarStyle): Dims {
  const base: Dims = s.body === 'female'
    ? { neck: 6.5, sh: 32, chest: 27, waist: 21, hip: 31, arm: 5.8, thigh: 14 }
    : { neck: 8, sh: 38, chest: 33, waist: 28, hip: 29, arm: 7, thigh: 14.5 };
  const k = { slim: 0.9, regular: 1, broad: 1.12 }[s.build];
  const kw = { slim: 0.88, regular: 1, broad: 1.22 }[s.build]; // 허리는 체형 차이가 더 크다
  return {
    neck: base.neck * (k * 0.5 + 0.5),
    sh: base.sh * k,
    chest: base.chest * k,
    waist: base.waist * kw,
    hip: base.hip * (k * 0.7 + 0.3),
    arm: base.arm * k,
    thigh: base.thigh * k,
  };
}

/** 몸통 왼쪽 절반 윤곽 (pad만큼 바깥으로) */
function torsoLeft(d: Dims, pad: number): Pt[] {
  return [
    [CX - d.neck - pad * 0.6, 70],
    [CX - d.sh * 0.62, 77 - pad * 0.4],
    [CX - d.sh - pad, 84],
    [CX - d.sh - pad + 1.5, 102],
    [CX - d.chest - pad, 124],
    [CX - d.waist - pad, 166],
    [CX - d.hip - pad, 202],
    [CX - d.hip - pad + 0.5, 222],
    [CX - d.hip - pad + 4, 238],
  ];
}

function armLimb(d: Dims): Limb {
  const sx = CX - d.sh + d.arm * 0.9;
  return {
    a: [sx, 88],
    c: [sx - 13, 150],
    b: [sx - 12, 208],
    w: (t) => d.arm * (1 - 0.32 * t) * (t < 0.12 ? 1.08 : 1),
  };
}

function legLimb(d: Dims): Limb {
  const hx = CX - d.hip * 0.5;
  return {
    a: [hx, 214],
    c: [hx + 1, 292],
    b: [CX - 11.5, 364],
    w: (t) => d.thigh * (1 - 0.55 * t) + (t > 0.45 && t < 0.75 ? 1.2 : 0),
  };
}

// ── 치마 ─────────────────────────────────────────────
/** 길이별 밑단 높이: 미니는 허벅지 중간, 무릎은 무릎 바로 아래, 롱은 종아리 아래 */
const HEM_Y: Record<SkirtSpec['length'], number> = { mini: 252, knee: 300, long: 346 };
/** 라인별 퍼짐 정도 (골반에서 밑단까지 내려가는 길이당 바깥으로 벌어지는 비율) */
const FLARE: Record<SkirtSpec['fit'], number> = { a: 0.3, h: 0.05, pleats: 0.24 };

/** 골반부터 밑단까지 치마 왼쪽 윤곽 (위→아래→가운데) */
function skirtLeft(d: Dims, s: SkirtSpec): Pt[] {
  const hem = HEM_Y[s.length];
  const hipW = d.hip + 3.5;
  const flare = FLARE[s.fit] * (hem - 214);
  return [
    [CX - hipW, 214],
    [CX - hipW - flare * 0.55, (214 + hem) / 2],
    [CX - hipW - flare, hem],
    [CX - (hipW + flare) * 0.45, hem + 3],
  ];
}

function skirtFolds(d: Dims, s: SkirtSpec, top: number): string {
  const hem = HEM_Y[s.length];
  const hipW = d.hip + 3.5;
  const hemW = hipW + FLARE[s.fit] * (hem - 214);
  if (s.fit === 'pleats') {
    return [-3, -2, -1, 0, 1, 2, 3]
      .map((k) => `M${f(CX + (k * hipW) / 3.6)} ${top + 4} L${f(CX + (k * hemW) / 3.6)} ${hem + (3 - Math.abs(k)) * 0.7}`)
      .join(' ');
  }
  if (s.fit === 'a') {
    return [-1, 1].map((k) => `M${f(CX + k * hipW * 0.45)} ${top + 18} Q${f(CX + k * hemW * 0.5)} ${(top + hem) / 2 + 10} ${f(CX + k * hemW * 0.62)} ${hem}`).join(' ');
  }
  return `M${CX} ${hem - 22} L${CX} ${hem + 2}`; // H라인 트임
}

// ── 그리기 도우미: 윤곽선 → 채움 → 음영 (겹친 모양의 안쪽 선은 감춰진다) ──
function Layered({ paths, fill, shade, part, extra, attrs }: {
  paths: string[]; fill: string; shade: string; part: string; extra?: ReactNode; attrs?: Record<string, string>;
}) {
  return (
    <g data-part={part} {...attrs}>
      {paths.map((d, i) => <path key={`o${i}`} d={d} fill={fill} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />)}
      {paths.map((d, i) => <path key={`f${i}`} d={d} fill={fill} />)}
      {paths.map((d, i) => <path key={`s${i}`} d={d} fill={`url(#${shade})`} />)}
      {extra}
    </g>
  );
}

function fold(d: string, light = false) {
  return <path d={d} fill="none" stroke={light ? '#ffffff40' : '#00000026'} strokeWidth="1.3" strokeLinecap="round" />;
}

// ── 머리카락 ─────────────────────────────────────────
function HairBack({ hair }: { hair: AvatarStyle['hair'] }) {
  if (hair === 'short') return null;
  const d = hair === 'bob'
    ? 'M77 36 C74 10 126 10 123 36 L124 64 C118 69 113 64 112 58 L88 58 C87 64 82 69 76 64 Z'
    : 'M77 36 C74 8 126 8 123 36 C127 62 129 92 125 116 C117 121 110 116 108 104 L92 104 C90 116 83 121 75 116 C71 92 73 62 77 36 Z';
  return <path data-part="hair-back" d={d} fill={HAIR} />;
}

function HairFront({ hair, body }: { hair: AvatarStyle['hair']; body: AvatarStyle['body'] }) {
  if (hair === 'short') {
    const d = body === 'female'
      ? 'M80 42 C77 15 92 10 102 10 C116 10 124 20 121 42 C119 30 112 23 104 23 C96 26 87 27 82 35 Z'
      : 'M80 38 C78 16 90 10 101 10 C114 10 123 18 120 38 C118 28 112 23 104 22 C96 25 88 25 83 31 Z';
    return <path data-part="hair" d={d} fill={HAIR} />;
  }
  const bangs = 'M79.5 40 C76 6 124 6 120.5 40 C116 28 108 24 99 26 C91 28 85 32 79.5 40 Z';
  if (hair === 'bob') return <path data-part="hair" d={bangs} fill={HAIR} />;
  const strand: Pt[] = [[81, 38], [77.5, 64], [79, 88], [83, 108], [89, 106], [86, 84], [84.5, 62], [84.5, 44]];
  return (
    <g data-part="hair" fill={HAIR}>
      <path d={bangs} />
      <path d={smooth(strand)} />
      <path d={smooth(mirror(strand))} />
    </g>
  );
}

function Face({ body }: { body: AvatarStyle['body'] }) {
  const lip = body === 'female' ? '#c0605f' : '#a5524f';
  return (
    <g data-part="face">
      <ellipse cx="92.5" cy="39.5" rx="2.1" ry="2.5" fill="#2b2522" />
      <ellipse cx="107.5" cy="39.5" rx="2.1" ry="2.5" fill="#2b2522" />
      <circle cx="93.2" cy="38.7" r="0.7" fill="#fff" />
      <circle cx="108.2" cy="38.7" r="0.7" fill="#fff" />
      <path d="M88 33.5 Q92.5 31 97 33.2 M103 33.2 Q107.5 31 112 33.5" fill="none" stroke={HAIR} strokeWidth={body === 'female' ? 1.2 : 1.7} strokeLinecap="round" />
      <path d="M100.5 41 Q98.6 46.5 100.8 47.6" fill="none" stroke="#00000030" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M95.5 51.5 Q100 54.5 104.5 51.5" fill="none" stroke={lip} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="89.5" cy="47" r="3.4" fill="#e88a8a" opacity="0.18" />
      <circle cx="110.5" cy="47" r="3.4" fill="#e88a8a" opacity="0.18" />
    </g>
  );
}

// ── 본체 ─────────────────────────────────────────────
interface Props {
  items: ClothingItem[];
  avatar?: AvatarStyle;
  height?: number;
}

export function OutfitAvatar({ items, avatar = DEFAULT_AVATAR, height = 260 }: Props) {
  const uid = safeId(useId());
  const shade = `${uid}-shade`;
  const skinShade = `${uid}-skinshade`;
  const shadow = `${uid}-shadow`;
  const pid = (i: ClothingItem) => `${uid}-${safeId(i.id)}`;
  const pick = (c: ClothingItem['category']) => items.find((i) => i.category === c);
  const dress = pick('dress');
  const top = dress ? undefined : pick('top');
  const bottom = dress ? undefined : pick('bottom');
  const legwear = pick('legwear');
  const outer = pick('outer');
  const shoes = pick('shoes');
  const acc = pick('accessory');

  const d = dims(avatar);
  const skin = SKIN[avatar.skin];
  const arm = armLimb(d);
  const leg = legLimb(d);
  const armR = (p: Pt[]) => smooth(mirror(p));

  // 몸
  const torso = smooth(sym(torsoLeft(d, 0)));
  const armL = limbShape(arm);
  const legL = limbShape(leg);
  const wrist = bez(arm.a, arm.c, arm.b, 1);
  const [wtx, wty] = bezTan(arm.a, arm.c, arm.b, 1);
  const hand: Pt = [wrist[0] + wtx * 6, wrist[1] + wty * 6];
  const handR: Pt = [2 * CX - hand[0], hand[1]];

  // 상의
  let topPart: ReactNode = null;
  if (top) {
    const fill = fillFor(top, pid(top));
    const shape = shapeOf(top);
    const longSleeve = shape !== 'short-sleeve';
    const hem = 218;
    const body = sym([[CX, 82], ...cutAt(torsoLeft(d, 2.6), hem)]);
    const sl = limbShape(arm, longSleeve ? 0.95 : 0.3, 2.4, false);
    const elbow = bez(arm.a, arm.c, arm.b, 0.5);
    const shirtCollar = shape === 'long-sleeve' && top.formality >= 4;
    topPart = (
      <Layered
        part="top"
        attrs={{ 'data-sleeve': longSleeve ? 'long' : 'short' }}
        paths={[smooth(sl), armR(sl), smooth(body)]}
        fill={fill}
        shade={shade}
        extra={
          <>
            {fold(`M${f(CX - d.waist + 3)} 192 Q${f(CX - d.waist + 9)} 197 ${f(CX - d.waist + 15)} 193`)}
            {fold(`M${f(2 * CX - (CX - d.waist + 3))} 192 Q${f(2 * CX - (CX - d.waist + 9))} 197 ${f(2 * CX - (CX - d.waist + 15))} 193`)}
            {longSleeve && fold(`M${f(elbow[0] - 3)} ${f(elbow[1] - 2)} Q${f(elbow[0] + 1)} ${f(elbow[1] + 2)} ${f(elbow[0] + 5)} ${f(elbow[1] - 1)}`)}
            {shape === 'knit' && fold(`M${f(CX - d.hip)} 210 L${f(CX + d.hip)} 210 M${f(CX - d.hip)} 214 L${f(CX + d.hip)} 214`, true)}
            {shirtCollar && (
              <g>
                <path d={`M${CX} 84 L${f(CX - d.neck - 3)} 70 L${f(CX - 8)} 92 Z M${CX} 84 L${f(CX + d.neck + 3)} 70 L${f(CX + 8)} 92 Z`} fill={fill} stroke={OUTLINE} strokeWidth="1.2" />
                {[110, 135, 160, 185].map((y) => <circle key={y} cx={CX} cy={y} r="1.3" fill="#00000035" />)}
              </g>
            )}
          </>
        }
      />
    );
  }

  // 하의
  let bottomPart: ReactNode = null;
  if (bottom?.skirt) {
    const fill = fillFor(bottom, pid(bottom));
    const s = bottom.skirt;
    const outline = smooth(sym([[CX - d.waist - 2.5, 188], [CX - d.waist - 3, 196], ...skirtLeft(d, s)]));
    bottomPart = (
      <Layered
        part="bottom"
        attrs={{ 'data-length': s.length === 'long' ? 'long' : 'short', 'data-skirt': s.length, 'data-hem': String(HEM_Y[s.length]) }}
        paths={[outline]}
        fill={fill}
        shade={shade}
        extra={
          <>
            {fold(`M${f(CX - d.waist - 2.5)} 196 Q${CX} 199 ${f(CX + d.waist + 2.5)} 196`)}
            {fold(skirtFolds(d, s, 196), s.fit === 'pleats' && ['black', 'navy', 'brown', 'denim'].includes(bottom.color))}
          </>
        }
      />
    );
  } else if (bottom) {
    const fill = fillFor(bottom, pid(bottom));
    const shorts = shapeOf(bottom) === 'shorts';
    const tEnd = shorts ? 0.36 : 1;
    const l = limbShape(leg, tEnd, 2.8, false);
    const hipBlock = smooth(sym([[CX - d.waist - 3, 194], [CX - d.hip - 3.4, 208], [CX - d.hip - 2.5, 226], [CX - d.hip * 0.3, 244], [CX, 246]]));
    const knee = bez(leg.a, leg.c, leg.b, 0.55);
    bottomPart = (
      <Layered
        part="bottom"
        attrs={{ 'data-length': shorts ? 'short' : 'long' }}
        paths={[hipBlock, smooth(l), smooth(mirror(l))]}
        fill={fill}
        shade={shade}
        extra={
          <>
            {fold(`M${CX} 200 L${CX} 238`)}
            {!shorts && fold(`M${f(knee[0] - 5)} ${f(knee[1])} Q${f(knee[0])} ${f(knee[1] + 3)} ${f(knee[0] + 5)} ${f(knee[1])}`)}
            {!shorts && fold(`M${f(2 * CX - knee[0] - 5)} ${f(knee[1])} Q${f(2 * CX - knee[0])} ${f(knee[1] + 3)} ${f(2 * CX - knee[0] + 5)} ${f(knee[1])}`)}
          </>
        }
      />
    );
  }

  // 원피스: 상체(몸판·소매) + 치마를 한 벌로
  let dressPart: ReactNode = null;
  if (dress) {
    const fill = fillFor(dress, pid(dress));
    const s: SkirtSpec = dress.skirt ?? { length: 'knee', fit: 'a' };
    const longSleeve = dress.warmth >= 2;
    const bodice = torsoLeft(d, 2.6).slice(0, 6); // 목 ~ 허리
    const body = smooth(sym([[CX, 82], ...bodice, [CX - d.waist - 3.2, 190], ...skirtLeft(d, s)]));
    const sl = limbShape(arm, longSleeve ? 0.95 : 0.28, 2.4, false);
    const elbow = bez(arm.a, arm.c, arm.b, 0.5);
    dressPart = (
      <Layered
        part="dress"
        attrs={{ 'data-sleeve': longSleeve ? 'long' : 'short', 'data-skirt': s.length, 'data-hem': String(HEM_Y[s.length]) }}
        paths={[body, smooth(sl), armR(sl)]}
        fill={fill}
        shade={shade}
        extra={
          <>
            {fold(`M${f(CX - d.waist - 2)} 168 Q${CX} 172 ${f(CX + d.waist + 2)} 168`)}
            {fold(skirtFolds(d, s, 172))}
            {longSleeve && fold(`M${f(elbow[0] - 3)} ${f(elbow[1] - 2)} Q${f(elbow[0] + 1)} ${f(elbow[1] + 2)} ${f(elbow[0] + 5)} ${f(elbow[1] - 1)}`)}
            {dress.formality >= 4 && [96, 118, 140].map((y) => <circle key={y} cx={CX} cy={y} r="1.3" fill="#00000035" />)}
          </>
        }
      />
    );
  }

  // 스타킹·레깅스: 맨다리 위, 치마 아래
  let legwearPart: ReactNode = null;
  if (legwear) {
    const sheer = shapeOf(legwear) === 'tights';
    const l = limbShape(leg, 0.99, 0.6);
    const hipBand = smooth(sym([[CX - d.hip - 0.5, 208], [CX - d.hip, 226], [CX - d.hip * 0.3, 242], [CX - 2, 244]]));
    legwearPart = (
      <Layered
        part="legwear"
        attrs={{ 'data-sheer': sheer ? 'true' : 'false', opacity: sheer ? '0.55' : '1' }}
        paths={[hipBand, smooth(l), smooth(mirror(l))]}
        fill={fillFor(legwear, pid(legwear))}
        shade={shade}
      />
    );
  }

  // 아우터 (앞이 열린 두 판 + 소매)
  let outerPart: ReactNode = null;
  if (outer) {
    const fill = fillFor(outer, pid(outer));
    const shape = shapeOf(outer);
    const long = shape !== 'jacket';
    const pad = shape === 'padding' ? 8 : 4.8;
    const end = long ? 312 : 230;
    const side = cutAt([...torsoLeft(d, pad).slice(0, 7), [CX - d.hip - pad - 3, 250], [CX - d.hip - pad - 7, 290], [CX - d.hip - pad - 9, 330]], end);
    const opening = long ? 11 : 9;
    const panel: Pt[] = [[CX - 6, 76], ...side, [CX - opening, end], [CX - opening, 150], [CX - 15, 108], [CX - 7, 84]];
    const sl = limbShape(arm, 0.97, pad - 1, false);
    const quilt = shape === 'padding'
      ? [130, 165, 200, 235, 270].map((y) => `M${f(CX - d.chest - pad)} ${y} Q${f(CX - d.chest / 2)} ${y + 3} ${f(CX - opening)} ${y} M${f(CX + opening)} ${y} Q${f(CX + d.chest / 2)} ${y + 3} ${f(CX + d.chest + pad)} ${y}`).join(' ')
      : '';
    outerPart = (
      <g filter={`url(#${shadow})`}>
        <Layered
          part="outer"
          attrs={{ 'data-length': long ? 'long' : 'short' }}
          paths={[smooth(sl), armR(sl), smooth(panel), smooth(mirror(panel))]}
          fill={fill}
          shade={shade}
          extra={
            <>
              {fold(`M${f(CX - 15)} 108 L${f(CX - opening)} 150 M${f(CX + 15)} 108 L${f(CX + opening)} 150`)}
              {quilt && fold(quilt, true)}
            </>
          }
        />
      </g>
    );
  }

  // 신발
  let shoesPart: ReactNode = null;
  if (shoes) {
    const fill = fillFor(shoes, pid(shoes));
    const foot: Pt[] = [[CX - 21, 362], [CX - 5, 361], [CX - 3, 372], [CX - 8, 377], [CX - 24, 377], [CX - 25, 370]];
    shoesPart = <Layered part="shoes" paths={[smooth(foot), smooth(mirror(foot))]} fill={fill} shade={shade} extra={fold(`M${CX - 24} 373 L${CX - 4} 373 M${CX + 4} 373 L${CX + 24} 373`, true)} />;
  }

  const accPart = acc ? (
    <Layered
      part="accessory"
      paths={['M77 30 Q77 7 100 7 Q123 7 123 30 Z', 'M72 29 L128 29 Q133 31 131 35 L72 35 Z']}
      fill={fillFor(acc, pid(acc))}
      shade={shade}
    />
  ) : null;

  const label = `추천 코디를 입은 모습: ${items.map((i) => `${i.name}(${shapeLabel(i)})`).join(', ')}`;

  return (
    <svg
      viewBox="0 0 200 386"
      height={height}
      width={(height * 200) / 386}
      role="img"
      aria-label={label}
      className="avatar"
      data-body={avatar.body}
      data-build={avatar.build}
      data-hair={avatar.hair}
      data-shoulder={f(d.sh)}
    >
      <defs>
        <linearGradient id={shade} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.2" />
          <stop offset="0.3" stopColor="#000" stopOpacity="0" />
          <stop offset="0.7" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id={skinShade} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.1" />
          <stop offset="0.4" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.12" />
        </linearGradient>
        <filter id={shadow} x="-20%" y="-10%" width="140%" height="130%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.6" floodOpacity="0.28" />
        </filter>
        {items.filter((i) => i.photo).map((i) => (
          <pattern key={i.id} id={pid(i)} patternContentUnits="objectBoundingBox" width="1" height="1">
            <image href={i.photo} width="1" height="1" preserveAspectRatio="xMidYMid slice" />
          </pattern>
        ))}
      </defs>

      <ellipse cx={CX} cy="379" rx="52" ry="5" fill="#00000014" />
      <HairBack hair={avatar.hair} />

      {/* 맨몸 (옷 아래) */}
      <Layered part="legs" paths={[smooth(legL), smooth(mirror(legL))]} fill={skin.fill} shade={skinShade} />
      <Layered part="torso" paths={[torso]} fill={skin.fill} shade={skinShade} />
      <Layered part="arms" paths={[smooth(armL), armR(armL)]} fill={skin.fill} shade={skinShade} />

      {/* 옷: 스타킹 → 하의 → 신발 → 상의(또는 원피스) → 아우터 */}
      {legwearPart}
      {bottomPart}
      {shoesPart}
      {topPart}
      {dressPart}
      {outerPart}

      {/* 목·얼굴·손은 옷 위 */}
      <g data-part="neck">
        <path d={`M${f(CX - d.neck)} 52 L${f(CX - d.neck)} 72 Q${CX} 80 ${f(CX + d.neck)} 72 L${f(CX + d.neck)} 52 Z`} fill={skin.fill} stroke={skin.line} strokeWidth="1" />
        <ellipse cx={CX} cy="59" rx={d.neck} ry="3" fill="#00000018" />
      </g>
      <ellipse cx="81" cy="41" rx="3.2" ry="5" fill={skin.fill} stroke={skin.line} strokeWidth="1" />
      <ellipse cx="119" cy="41" rx="3.2" ry="5" fill={skin.fill} stroke={skin.line} strokeWidth="1" />
      <ellipse data-part="head" cx={CX} cy="37" rx="19" ry={avatar.body === 'female' ? 21.5 : 22.5} fill={skin.fill} stroke={skin.line} strokeWidth="1.2" />
      <Face body={avatar.body} />
      <HairFront hair={avatar.hair} body={avatar.body} />
      {accPart}
      <g data-part="hands" fill={skin.fill} stroke={skin.line} strokeWidth="1">
        <ellipse cx={hand[0]} cy={hand[1]} rx={d.arm * 0.78} ry={d.arm * 1.05} />
        <ellipse cx={handR[0]} cy={handR[1]} rx={d.arm * 0.78} ry={d.arm * 1.05} />
      </g>
    </svg>
  );
}
