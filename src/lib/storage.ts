/**
 * 저장소: 브라우저 IndexedDB (서버·계정 없음).
 * 사진(data URL)까지 들어가므로 용량 제한이 작은 localStorage 대신 IndexedDB를 쓴다.
 */
import { createStore, get, set, clear } from 'idb-keyval';
import { CATEGORIES, type ClothingItem, type Profile } from './types';
import { COLOR_NAMES } from './color';

const store = createStore('cloth-db', 'kv');

const K_ITEMS = 'items';
const K_PROFILE = 'profile';

const DEFAULT_PROFILE: Profile = { coldSensitivity: 0 };

export async function loadItems(): Promise<ClothingItem[]> {
  return (await get<ClothingItem[]>(K_ITEMS, store)) ?? [];
}

export async function saveItems(items: ClothingItem[]): Promise<void> {
  await set(K_ITEMS, items, store);
}

export async function loadProfile(): Promise<Profile> {
  return (await get<Profile>(K_PROFILE, store)) ?? DEFAULT_PROFILE;
}

export async function saveProfile(p: Profile): Promise<void> {
  await set(K_PROFILE, p, store);
}

/** "이걸로 입을래요" → 착용 횟수 +1, 마지막 착용일 기록 */
export async function markWorn(ids: string[], date: string): Promise<ClothingItem[]> {
  const items = await loadItems();
  const idSet = new Set(ids);
  const next = items.map((i) =>
    idSet.has(i.id) && i.lastWornAt !== date ? { ...i, wearCount: i.wearCount + 1, lastWornAt: date } : i,
  );
  await saveItems(next);
  return next;
}

// ── 백업 ────────────────────────────────────────────
interface Backup {
  app: 'today-what-to-wear';
  version: 1;
  items: ClothingItem[];
  profile: Profile;
}

export async function exportData(): Promise<string> {
  const backup: Backup = { app: 'today-what-to-wear', version: 1, items: await loadItems(), profile: await loadProfile() };
  return JSON.stringify(backup);
}

function isItem(x: unknown): x is ClothingItem {
  if (typeof x !== 'object' || x === null) return false;
  const i = x as Record<string, unknown>;
  return (
    typeof i.id === 'string' &&
    typeof i.name === 'string' &&
    CATEGORIES.includes(i.category as ClothingItem['category']) &&
    COLOR_NAMES.includes(i.color as ClothingItem['color']) &&
    typeof i.warmth === 'number' &&
    typeof i.formality === 'number'
  );
}

export async function importData(json: string): Promise<number> {
  const data = JSON.parse(json) as Partial<Backup>;
  if (data.app !== 'today-what-to-wear' || !Array.isArray(data.items) || !data.items.every(isItem)) {
    throw new Error('오늘 뭐 입지 백업 파일이 아니에요');
  }
  await saveItems(data.items);
  if (data.profile) await saveProfile(data.profile);
  return data.items.length;
}

export async function clearAllForTest(): Promise<void> {
  await clear(store);
}
