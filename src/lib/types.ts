// ── 옷장 ─────────────────────────────────────────────
/** dress(원피스)는 상의+하의 칸을 한 번에 채운다. legwear는 스타킹·레깅스 */
export type Category = 'top' | 'bottom' | 'dress' | 'outer' | 'legwear' | 'shoes' | 'accessory';

export const CATEGORIES: Category[] = ['top', 'bottom', 'dress', 'outer', 'legwear', 'shoes', 'accessory'];

export const CATEGORY_LABELS: Record<Category, string> = {
  top: '상의',
  bottom: '하의',
  dress: '원피스',
  outer: '아우터',
  legwear: '스타킹·레깅스',
  shoes: '신발',
  accessory: '악세사리',
};

export const CATEGORY_EMOJI: Record<Category, string> = {
  top: '👕',
  bottom: '👖',
  dress: '👗',
  outer: '🧥',
  legwear: '🧦',
  shoes: '👟',
  accessory: '🧢',
};

export type SkirtLength = 'mini' | 'knee' | 'long';
export type SkirtFit = 'a' | 'h' | 'pleats';

export const SKIRT_LENGTH_LABELS: Record<SkirtLength, string> = { mini: '미니', knee: '무릎(미디)', long: '롱' };
export const SKIRT_FIT_LABELS: Record<SkirtFit, string> = { a: 'A라인', h: 'H라인', pleats: '플리츠' };

export interface SkirtSpec {
  length: SkirtLength;
  fit: SkirtFit;
}

export type ColorName =
  | 'black' | 'white' | 'gray' | 'navy' | 'beige' | 'brown' | 'denim' | 'khaki'
  | 'red' | 'orange' | 'yellow' | 'green' | 'skyblue' | 'blue' | 'purple' | 'pink';

/** 1~5 단계 */
export type Level = 1 | 2 | 3 | 4 | 5;

export interface ClothingItem {
  id: string;
  name: string;
  category: Category;
  color: ColorName;
  /** 두께(보온) 1: 매우 얇음 ~ 5: 매우 두꺼움 */
  warmth: Level;
  /** 격식 1: 매우 편함 ~ 5: 매우 포멀 */
  formality: Level;
  waterproof: boolean;
  /** 하의면 치마, 원피스면 치마 부분의 길이·라인 (하의에 없으면 바지) */
  skirt?: SkirtSpec;
  /** 리사이즈된 JPEG data URL (브라우저 안에만 저장) */
  photo?: string;
  wearCount: number;
  /** YYYY-MM-DD */
  lastWornAt?: string;
  createdAt: string;
}

// ── 날씨 ─────────────────────────────────────────────
export interface Place {
  city: string;
  lat: number;
  lon: number;
}

export interface Weather {
  city: string;
  tempNow: number;
  feelsLike: number;
  tempMin: number;
  tempMax: number;
  /** 오늘 최대 강수확률 % */
  precipProb: number;
  condition: string;
  /** WMO weather code */
  code: number;
  /** m/s */
  windSpeed: number;
  source: 'open-meteo' | 'mock';
  fetchedAt: string;
}

// ── 상황 ─────────────────────────────────────────────
export type Activity = 'work' | 'school' | 'exercise' | 'meal' | 'date' | 'home' | 'travel';

export const ACTIVITY_LABELS: Record<Activity, { label: string; emoji: string }> = {
  work: { label: '출근·미팅', emoji: '🏢' },
  school: { label: '학교·수업', emoji: '🎓' },
  exercise: { label: '운동·야외', emoji: '🏃' },
  meal: { label: '식사·모임', emoji: '🍽️' },
  date: { label: '데이트', emoji: '💑' },
  home: { label: '집에서', emoji: '🏠' },
  travel: { label: '여행·나들이', emoji: '✈️' },
};

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'all_day';

export const TIME_LABELS: Record<TimeOfDay, string> = {
  morning: '오전',
  afternoon: '오후',
  evening: '저녁',
  all_day: '하루 종일',
};

export interface Situation {
  activities: Activity[];
  timeOfDay: TimeOfDay;
}

// ── 프로필 ───────────────────────────────────────────
export interface AvatarStyle {
  body: 'male' | 'female';
  build: 'slim' | 'regular' | 'broad';
  hair: 'short' | 'bob' | 'long';
  skin: 'light' | 'medium' | 'deep';
}

export const DEFAULT_AVATAR: AvatarStyle = { body: 'male', build: 'regular', hair: 'short', skin: 'light' };

export const AVATAR_LABELS = {
  body: { male: '남성', female: '여성' },
  build: { slim: '마른 편', regular: '보통', broad: '듬직한 편' },
  hair: { short: '짧은 머리', bob: '단발', long: '긴 머리' },
  skin: { light: '밝은 톤', medium: '중간 톤', deep: '어두운 톤' },
} as const;

export interface Profile {
  /** -1: 더위를 많이 탐, 0: 보통, 1: 추위를 많이 탐 */
  coldSensitivity: -1 | 0 | 1;
  /** 추천 화면 마네킹 모습 (없으면 DEFAULT_AVATAR) */
  avatar?: AvatarStyle;
}

// ── 추천 결과 ────────────────────────────────────────
export interface Outfit {
  items: ClothingItem[];
  score: number;
  reasons: string[];
}

export interface Recommendation {
  outfits: Outfit[];
  /** 추천에 필요한데 옷장에 없는 카테고리 */
  missing: Category[];
  tips: string[];
  effectiveTemp: number;
}
