/**
 * 규칙 기반 코디 추천 엔진 (외부 AI API 없음).
 *
 * 점수 = 두께 적합도 + 격식 적합도 + 색 조합 + 비/눈 대응 + 최근 착용 회피
 * 옷장에서 가능한 조합을 모두 만들어 점수순으로 메인 1벌 + 대안 2벌을 고른다.
 */
import { describeHarmony, harmonyScore } from './color';
import {
  ACTIVITY_LABELS, CATEGORY_LABELS,
  type Activity, type Category, type ClothingItem, type Outfit, type Profile,
  type Recommendation, type Situation, type Weather,
} from './types';

type Range = [number, number];

export interface TempBand {
  label: string;
  top: Range;
  bottom: Range;
  outer: 'none' | 'optional' | 'required';
  outerWarmth: Range;
}

/** 기온별 옷차림 표 (한국에서 흔히 쓰는 8단계 기준을 1~5 두께로 옮김) */
const BANDS: Array<{ min: number } & TempBand> = [
  { min: 28, label: '한여름', top: [1, 1], bottom: [1, 1], outer: 'none', outerWarmth: [1, 1] },
  { min: 23, label: '더운', top: [1, 2], bottom: [1, 2], outer: 'none', outerWarmth: [1, 1] },
  { min: 20, label: '선선한', top: [2, 2], bottom: [2, 2], outer: 'optional', outerWarmth: [1, 2] },
  { min: 17, label: '약간 쌀쌀한', top: [2, 3], bottom: [2, 3], outer: 'optional', outerWarmth: [2, 2] },
  { min: 12, label: '쌀쌀한', top: [2, 3], bottom: [2, 3], outer: 'required', outerWarmth: [2, 3] },
  { min: 9, label: '추운', top: [3, 3], bottom: [3, 3], outer: 'required', outerWarmth: [3, 3] },
  { min: 5, label: '꽤 추운', top: [3, 4], bottom: [3, 4], outer: 'required', outerWarmth: [4, 4] },
  { min: -Infinity, label: '한겨울', top: [4, 5], bottom: [3, 5], outer: 'required', outerWarmth: [5, 5] },
];

export function tempBand(t: number): TempBand {
  const band = BANDS.find((b) => t >= b.min) ?? BANDS[BANDS.length - 1]!;
  const { label, top, bottom, outer, outerWarmth } = band;
  return { label, top, bottom, outer, outerWarmth };
}

/** 외출 시간대·바람·추위 민감도를 반영한 "옷을 맞출 기온" */
export function effectiveTemp(w: Weather, s: Situation, p: Profile): number {
  const range = w.tempMax - w.tempMin;
  const base = {
    morning: w.tempMin + range * 0.25,
    afternoon: w.tempMax,
    evening: w.tempMin + range * 0.4,
    // 하루 종일이면 쌀쌀한 시간대 쪽에 맞추고, 겉옷으로 조절
    all_day: w.tempMin + range * 0.4,
  }[s.timeOfDay];
  const windChill = w.feelsLike - w.tempNow;
  return Math.round(base + windChill - 3 * p.coldSensitivity);
}

const FORMALITY: Record<Activity, number> = {
  work: 4, date: 3, meal: 3, school: 2, travel: 2, exercise: 1, home: 1,
};

export function targetFormality(s: Situation): number {
  if (s.activities.length === 0) return 2;
  return Math.max(...s.activities.map((a) => FORMALITY[a]));
}

function rangeDistance(v: number, [lo, hi]: Range): number {
  if (v < lo) return lo - v;
  if (v > hi) return v - hi;
  return 0;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

export function isWet(w: Weather): boolean {
  // WMO: 51~67 이슬비·비, 71~77 눈, 80~86 소나기·눈 소나기, 95~99 뇌우
  const wetCode = (w.code >= 51 && w.code <= 67) || (w.code >= 71 && w.code <= 86) || w.code >= 95;
  return w.precipProb >= 50 || wetCode;
}

interface Ctx {
  band: TempBand;
  formality: number;
  wet: boolean;
  today: string;
}

/** 치마 길이별로 다리를 덮는 정도 (바지는 두께 그대로) */
const SKIRT_LEG_CAP = { mini: 0.5, knee: 1, long: 2 } as const;

/** 다리 보온 = 하의(바지 두께 / 치마·원피스는 길이만큼) + 스타킹·레깅스 */
export function legWarmth(lower: ClothingItem, legwear?: ClothingItem): number {
  const skirt = lower.category === 'dress' ? (lower.skirt ?? { length: 'knee', fit: 'a' }) : lower.skirt;
  const base = skirt ? Math.min(lower.warmth, SKIRT_LEG_CAP[skirt.length]) : lower.warmth;
  return Math.min(5, base + (legwear?.warmth ?? 0));
}

/** 다리가 드러나 스타킹·레깅스를 함께 신을 수 있는 하의인가 */
export function showsLegs(lower: ClothingItem): boolean {
  return lower.category === 'dress' || (lower.category === 'bottom' && lower.skirt !== undefined);
}

/** 맞춰야 할 다리 보온 범위. 추운 날(9°C 이하) 치마·원피스는 다리가 드러나 한 단계 더 따뜻하게 */
export function legTarget(lower: ClothingItem, band: TempBand): Range {
  const [lo, hi] = band.bottom;
  return showsLegs(lower) && lo >= 3 ? [Math.min(5, lo + 1), Math.min(5, hi + 1)] : [lo, hi];
}

function legScore(lower: ClothingItem, legwear: ClothingItem | undefined, c: Ctx): number {
  return -1.5 * rangeDistance(legWarmth(lower, legwear), legTarget(lower, c.band)) - (legwear ? 0.5 : 0);
}

/** 옷 한 벌 단독 점수 (조합 전에 후보를 줄이는 데 사용). 다리 보온은 조합에서 따로 본다 */
function itemScore(it: ClothingItem, c: Ctx): number {
  let s = 0;
  if (it.category === 'top' || it.category === 'dress') s -= 2 * rangeDistance(it.warmth, c.band.top);
  if (it.category === 'outer') s -= 2 * rangeDistance(it.warmth, c.band.outerWarmth);
  // 원피스는 상의+하의 두 벌 몫이라 격식 차이를 두 배로 본다
  const fw = it.category === 'dress' ? 3 : 1.5;
  if (it.category !== 'accessory' && it.category !== 'legwear') s -= fw * Math.abs(it.formality - c.formality);
  if (c.wet && it.waterproof && it.category === 'outer') s += 3;
  if (c.wet && it.waterproof && it.category === 'shoes') s += 2;
  if (it.lastWornAt && daysBetween(it.lastWornAt, c.today) <= 1) s -= 2;
  s -= 0.02 * Math.min(it.wearCount, 50); // 덜 입은 옷을 조금 더 자주
  return s;
}

function topCandidates(items: ClothingItem[], cat: Category, c: Ctx, n = 6, legwears: ClothingItem[] = []): ClothingItem[] {
  const key = (it: ClothingItem) => {
    if (it.category !== 'bottom' && it.category !== 'dress') return itemScore(it, c);
    const opts = showsLegs(it) ? [undefined, ...legwears] : [undefined];
    return itemScore(it, c) + Math.max(...opts.map((l) => legScore(it, l, c)));
  };
  return items
    .filter((i) => i.category === cat)
    .sort((a, b) => key(b) - key(a))
    .slice(0, n);
}

function outfitScore(parts: ClothingItem[], c: Ctx, hasOuterOption: boolean): number {
  let s = parts.reduce((sum, it) => sum + itemScore(it, c), 0);
  const lower = parts.find((p) => p.category === 'bottom' || p.category === 'dress');
  if (lower) s += legScore(lower, parts.find((p) => p.category === 'legwear'), c);
  s += 1.2 * harmonyScore(parts.map((p) => p.color));
  const hasOuter = parts.some((p) => p.category === 'outer');
  if (c.band.outer === 'none' && hasOuter) s -= 6;
  if (c.band.outer === 'required' && !hasOuter && hasOuterOption) s -= 5;
  return s;
}

function buildReasons(parts: ClothingItem[], c: Ctx, w: Weather, t: number, s: Situation): string[] {
  const reasons: string[] = [];
  const outerNeed = { none: '아우터 없이 가볍게 입어도 되는', optional: '얇은 겉옷이 있으면 좋은', required: '아우터가 필요한' }[c.band.outer];
  reasons.push(`오늘 ${w.city}은(는) 체감 기준 ${t}°C, ${c.band.label} 날씨라 ${outerNeed} 날이에요.`);
  if (s.activities.length > 0) {
    const labels = s.activities.map((a) => ACTIVITY_LABELS[a].label).join(', ');
    reasons.push(`${labels} 일정에 맞춰 격식 ${c.formality}단계(1~5)에 가까운 옷으로 골랐어요.`);
  }
  reasons.push(describeHarmony(parts.map((p) => p.color)));
  const lower = parts.find((p) => p.category === 'bottom' || p.category === 'dress');
  const legwear = parts.find((p) => p.category === 'legwear');
  if (lower && legwear) {
    reasons.push(`${lower.name} 아래로 다리가 드러나서 ${legwear.name}을(를) 함께 골랐어요.`);
  }
  const waterproof = parts.filter((p) => p.waterproof);
  if (c.wet && waterproof.length > 0) {
    reasons.push(`비·눈 소식이 있어 방수되는 ${waterproof.map((p) => p.name).join(', ')}을(를) 넣었어요.`);
  }
  return reasons;
}

function buildTips(w: Weather, t: number, s: Situation): string[] {
  const tips: string[] = [];
  if (isWet(w)) tips.push(`강수확률 ${w.precipProb}% — 우산을 챙기세요.`);
  if (w.code >= 71 && w.code <= 86) tips.push('눈 소식이 있어요. 밑창이 미끄럽지 않은 신발이 좋아요.');
  const range = Math.round(w.tempMax - w.tempMin);
  if (range >= 8) tips.push(`일교차가 ${range}°C로 커요. 벗고 입기 쉬운 겉옷이 좋아요.`);
  if (t <= 4) tips.push('목도리·장갑을 챙기면 체감이 훨씬 나아요.');
  if (t >= 28) tips.push('통풍 잘 되는 소재와 자외선 차단을 챙기세요.');
  if (s.activities.includes('exercise')) tips.push('운동 뒤 갈아입을 여벌 티셔츠가 있으면 좋아요.');
  return tips;
}

export interface RecommendInput {
  items: ClothingItem[];
  weather: Weather;
  situation: Situation;
  profile: Profile;
  /** YYYY-MM-DD (테스트에서 고정하기 위해 주입) */
  today: string;
}

export function recommend({ items, weather, situation, profile, today }: RecommendInput): Recommendation {
  const t = effectiveTemp(weather, situation, profile);
  const band = tempBand(t);
  const c: Ctx = { band, formality: targetFormality(situation), wet: isWet(weather), today };
  const tips = buildTips(weather, t, situation);

  const has = (cat: Category) => items.some((i) => i.category === cat);
  const separates = has('top') && has('bottom');
  const missing: Category[] = has('dress') ? [] : (['top', 'bottom'] as const).filter((cat) => !has(cat));
  if (band.outer === 'required' && !has('outer')) missing.push('outer');
  if (!separates && !has('dress')) {
    return { outfits: [], missing, tips, effectiveTemp: t };
  }

  const legwears = topCandidates(items, 'legwear', c, 4);
  const tops = separates ? topCandidates(items, 'top', c) : [];
  const bottoms = separates ? topCandidates(items, 'bottom', c, 6, legwears) : [];
  const dresses = topCandidates(items, 'dress', c, 6, legwears);
  const outers = topCandidates(items, 'outer', c);
  const shoes = topCandidates(items, 'shoes', c, 4);
  const outerOptions: Array<ClothingItem | undefined> =
    band.outer === 'none' || outers.length === 0 ? [undefined, ...outers] : band.outer === 'optional' ? [undefined, ...outers] : outers;
  const shoeOptions: Array<ClothingItem | undefined> = shoes.length > 0 ? shoes : [undefined];

  // 몸통·다리 조합: 상의+하의, 또는 원피스 한 벌
  const cores: ClothingItem[][] = [
    ...tops.flatMap((top) => bottoms.map((bottom) => [top, bottom])),
    ...dresses.map((d) => [d]),
  ];
  const combos: Array<{ parts: ClothingItem[]; score: number }> = [];
  for (const core of cores) {
    const lower = core[core.length - 1]!;
    const legOptions: Array<ClothingItem | undefined> = showsLegs(lower) ? [undefined, ...legwears] : [undefined];
    for (const legwear of legOptions) {
      for (const outer of outerOptions) {
        for (const shoe of shoeOptions) {
          const parts = [...core, legwear, outer, shoe].filter((p): p is ClothingItem => p !== undefined);
          combos.push({ parts, score: outfitScore(parts, c, outers.length > 0) });
        }
      }
    }
  }
  combos.sort((a, b) => b.score - a.score);

  // 메인 + 대안 2벌: 상의·하의 조합이 서로 다른 것만
  const picked: typeof combos = [];
  const seen = new Set<string>();
  for (const combo of combos) {
    const key = combo.parts.filter((p) => p.category === 'top' || p.category === 'bottom' || p.category === 'dress').map((p) => p.id).join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(combo);
    if (picked.length === 3) break;
  }

  const accessories = items.filter((i) => i.category === 'accessory');
  const outfits: Outfit[] = picked.map(({ parts, score }) => {
    const withAcc = [...parts];
    const base = harmonyScore(parts.map((p) => p.color));
    const acc = accessories
      .filter((a) => harmonyScore([...parts, a].map((p) => p.color)) >= base)
      .sort((a, b) => Math.abs(a.formality - c.formality) - Math.abs(b.formality - c.formality))[0];
    if (acc) withAcc.push(acc);
    return { items: withAcc, score, reasons: buildReasons(withAcc, c, weather, t, situation) };
  });

  // 옷장에 맞는 두께가 없어서 얇은 옷이 골라졌으면 솔직하게 알린다
  const main = outfits[0];
  if (main) {
    const lower = main.items.find((i) => i.category === 'bottom' || i.category === 'dress');
    const legwear = main.items.find((i) => i.category === 'legwear');
    const coldLegs = lower !== undefined && legWarmth(lower, legwear) < legTarget(lower, band)[0];
    if (coldLegs && showsLegs(lower) && !legwear) {
      tips.unshift(`${lower.name}만으로는 다리가 추워요. 레깅스·기모 스타킹을 등록하면 함께 추천해요.`);
    }
    const tooThin = main.items.filter(
      (i) =>
        ((i.category === 'top' || i.category === 'dress') && i.warmth < band.top[0]) ||
        (i.category === 'bottom' && !i.skirt && coldLegs),
    );
    if (tooThin.length > 0) {
      tips.unshift(
        `${tooThin.map((i) => i.name).join(', ')}은(는) 오늘 기온엔 얇아요. 옷장에 더 두꺼운 ${tooThin.map((i) => CATEGORY_LABELS[i.category]).join('·')}을(를) 등록하면 더 맞게 추천돼요.`,
      );
    }
  }

  return { outfits, missing, tips, effectiveTemp: t };
}

export function missingMessage(missing: Category[]): string {
  if (missing.length === 0) return '';
  const names = missing.map((m) => CATEGORY_LABELS[m]);
  return `${names.join('·')}이(가) 옷장에 없어요. 옷장에서 먼저 등록해 주세요.`;
}
