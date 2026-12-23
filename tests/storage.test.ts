import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadItems, saveItems, loadProfile, saveProfile, markWorn,
  exportData, importData, clearAllForTest,
} from '../src/lib/storage';
import type { ClothingItem } from '../src/lib/types';

const shirt: ClothingItem = {
  id: 'a', name: '셔츠', category: 'top', color: 'white', warmth: 2, formality: 4,
  waterproof: false, wearCount: 0, createdAt: '2026-12-01T00:00:00.000Z',
};

beforeEach(async () => {
  await clearAllForTest();
});

describe('storage (IndexedDB)', () => {
  it('처음엔 빈 옷장, 저장하면 다시 읽힌다', async () => {
    expect(await loadItems()).toEqual([]);
    await saveItems([shirt]);
    expect(await loadItems()).toEqual([shirt]);
  });

  it('프로필 기본값은 추위 보통', async () => {
    expect(await loadProfile()).toEqual({ coldSensitivity: 0 });
    await saveProfile({ coldSensitivity: 1 });
    expect(await loadProfile()).toEqual({ coldSensitivity: 1 });
  });

  it('입었어요 → 착용 횟수와 날짜가 기록된다', async () => {
    await saveItems([shirt]);
    const items = await markWorn(['a'], '2026-12-23');
    expect(items[0]).toMatchObject({ wearCount: 1, lastWornAt: '2026-12-23' });
    expect((await loadItems())[0]!.wearCount).toBe(1);
  });

  it('백업 JSON으로 내보내고 다시 불러온다', async () => {
    await saveItems([shirt]);
    await saveProfile({ coldSensitivity: -1 });
    const json = await exportData();
    await clearAllForTest();
    await importData(json);
    expect(await loadItems()).toEqual([shirt]);
    expect(await loadProfile()).toEqual({ coldSensitivity: -1 });
  });

  it('형식이 틀린 백업은 거부한다', async () => {
    await expect(importData('{"foo":1}')).rejects.toThrow();
  });
});

describe('마네킹 설정 저장', () => {
  it('예전 프로필(마네킹 설정 없음)도 그대로 읽힌다', async () => {
    await saveProfile({ coldSensitivity: 1 });
    const p = await loadProfile();
    expect(p.coldSensitivity).toBe(1);
    expect(p.avatar).toBeUndefined();
  });
  it('마네킹 설정을 저장하고 다시 읽는다', async () => {
    const avatar = { body: 'female', build: 'broad', hair: 'bob', skin: 'medium' } as const;
    await saveProfile({ coldSensitivity: 0, avatar });
    expect((await loadProfile()).avatar).toEqual(avatar);
  });
});
