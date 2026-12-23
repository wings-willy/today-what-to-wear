import { describe, it, expect } from 'vitest';
import { recommend, effectiveTemp, tempBand, targetFormality } from '../src/lib/recommend';
import type { ClothingItem, Weather, Situation, Profile } from '../src/lib/types';
import { sampleItems } from '../src/lib/samples';

let seq = 0;
function item(p: Partial<ClothingItem> & Pick<ClothingItem, 'category'>): ClothingItem {
  seq += 1;
  return {
    id: `i${seq}`,
    name: p.name ?? `${p.category}-${seq}`,
    color: 'black',
    warmth: 2,
    formality: 2,
    waterproof: false,
    wearCount: 0,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...p,
  };
}

function weather(p: Partial<Weather> = {}): Weather {
  return {
    city: '서울',
    tempNow: 15,
    feelsLike: 15,
    tempMin: 15,
    tempMax: 15,
    precipProb: 0,
    condition: '맑음',
    code: 0,
    windSpeed: 1,
    source: 'mock',
    fetchedAt: '2026-12-23T00:00:00.000Z',
    ...p,
  };
}

const workDay: Situation = { activities: ['work'], timeOfDay: 'all_day' };
const normal: Profile = { coldSensitivity: 0 };
const TODAY = '2026-12-23';

describe('effectiveTemp', () => {
  it('추위를 많이 타면 체감 기준을 3도 낮춘다', () => {
    const w = weather({ tempNow: 10, feelsLike: 10, tempMin: 10, tempMax: 10 });
    expect(effectiveTemp(w, workDay, { coldSensitivity: 1 })).toBe(7);
    expect(effectiveTemp(w, workDay, { coldSensitivity: -1 })).toBe(13);
  });

  it('오후 외출은 최고기온 쪽, 아침 외출은 최저기온 쪽에 맞춘다', () => {
    const w = weather({ tempNow: 10, feelsLike: 10, tempMin: 5, tempMax: 15 });
    const morning = effectiveTemp(w, { activities: [], timeOfDay: 'morning' }, normal);
    const afternoon = effectiveTemp(w, { activities: [], timeOfDay: 'afternoon' }, normal);
    expect(morning).toBeLessThan(afternoon);
    expect(afternoon).toBe(15);
  });

  it('바람 때문에 체감온도가 낮으면 그만큼 반영한다', () => {
    const w = weather({ tempNow: 10, feelsLike: 6, tempMin: 10, tempMax: 10 });
    expect(effectiveTemp(w, workDay, normal)).toBe(6);
  });
});

describe('tempBand', () => {
  it('28도 이상은 아우터가 필요 없다', () => {
    expect(tempBand(30).outer).toBe('none');
  });
  it('12~16도는 아우터가 필요하다', () => {
    expect(tempBand(14).outer).toBe('required');
  });
  it('4도 이하는 가장 따뜻한 아우터(5)를 요구한다', () => {
    expect(tempBand(0).outerWarmth).toEqual([5, 5]);
  });
});

describe('targetFormality', () => {
  it('출근이 있으면 단정한 옷(4)', () => {
    expect(targetFormality({ activities: ['work', 'meal'], timeOfDay: 'all_day' })).toBe(4);
  });
  it('운동만 있으면 가장 편한 옷(1)', () => {
    expect(targetFormality({ activities: ['exercise'], timeOfDay: 'morning' })).toBe(1);
  });
  it('일정이 없으면 기본 2', () => {
    expect(targetFormality({ activities: [], timeOfDay: 'all_day' })).toBe(2);
  });
});

describe('recommend', () => {
  it('상의나 하의가 없으면 추천 없이 부족한 카테고리를 알려준다', () => {
    const r = recommend({
      items: [item({ category: 'top' })],
      weather: weather(),
      situation: workDay,
      profile: normal,
      today: TODAY,
    });
    expect(r.outfits).toHaveLength(0);
    expect(r.missing).toContain('bottom');
  });

  it('추운 날엔 두꺼운 아우터를, 더운 날엔 아우터 없이 추천한다', () => {
    const items = [
      item({ category: 'top', name: '반팔', warmth: 1 }),
      item({ category: 'top', name: '니트', warmth: 4 }),
      item({ category: 'bottom', name: '반바지', warmth: 1 }),
      item({ category: 'bottom', name: '기모 바지', warmth: 4 }),
      item({ category: 'outer', name: '패딩', warmth: 5 }),
      item({ category: 'outer', name: '가디건', warmth: 2 }),
    ];
    const cold = recommend({ items, weather: weather({ tempNow: -2, feelsLike: -2, tempMin: -2, tempMax: -2 }), situation: workDay, profile: normal, today: TODAY });
    const main = cold.outfits[0]!;
    expect(main.items.map((i) => i.name)).toEqual(expect.arrayContaining(['니트', '기모 바지', '패딩']));

    const hot = recommend({ items, weather: weather({ tempNow: 30, feelsLike: 30, tempMin: 30, tempMax: 30 }), situation: workDay, profile: normal, today: TODAY });
    const hotMain = hot.outfits[0]!;
    expect(hotMain.items.find((i) => i.category === 'outer')).toBeUndefined();
    expect(hotMain.items.map((i) => i.name)).toEqual(expect.arrayContaining(['반팔', '반바지']));
  });

  it('출근 일정엔 격식 있는 옷을, 운동엔 편한 옷을 고른다', () => {
    const items = [
      item({ category: 'top', name: '셔츠', formality: 4, color: 'white' }),
      item({ category: 'top', name: '트레이닝 티', formality: 1, color: 'gray' }),
      item({ category: 'bottom', name: '슬랙스', formality: 4, color: 'navy' }),
      item({ category: 'bottom', name: '조거 팬츠', formality: 1, color: 'black' }),
    ];
    const w = weather({ tempNow: 24, feelsLike: 24, tempMin: 24, tempMax: 24 });
    const work = recommend({ items, weather: w, situation: workDay, profile: normal, today: TODAY });
    expect(work.outfits[0]!.items.map((i) => i.name).sort()).toEqual(['셔츠', '슬랙스']);
    const gym = recommend({ items, weather: w, situation: { activities: ['exercise'], timeOfDay: 'morning' }, profile: normal, today: TODAY });
    expect(gym.outfits[0]!.items.map((i) => i.name).sort()).toEqual(['조거 팬츠', '트레이닝 티']);
  });

  it('비 올 확률이 높으면 방수 아우터를 고르고 우산 팁을 준다', () => {
    const items = [
      item({ category: 'top', warmth: 2 }),
      item({ category: 'bottom', warmth: 2 }),
      item({ category: 'outer', name: '자켓', warmth: 3 }),
      item({ category: 'outer', name: '방수 자켓', warmth: 3, waterproof: true }),
    ];
    const r = recommend({ items, weather: weather({ precipProb: 80, condition: '비' }), situation: workDay, profile: normal, today: TODAY });
    expect(r.outfits[0]!.items.map((i) => i.name)).toContain('방수 자켓');
    expect(r.tips.join(' ')).toContain('우산');
  });

  it('원색 세 가지보다 기본색 + 포인트 한 색 조합을 선호한다', () => {
    const items = [
      item({ category: 'top', name: '빨강 티', color: 'red' }),
      item({ category: 'top', name: '흰 티', color: 'white' }),
      item({ category: 'bottom', name: '초록 바지', color: 'green' }),
      item({ category: 'bottom', name: '청바지', color: 'denim' }),
      item({ category: 'shoes', name: '노랑 운동화', color: 'yellow' }),
    ];
    const r = recommend({ items, weather: weather({ tempNow: 22, feelsLike: 22, tempMin: 22, tempMax: 22 }), situation: { activities: [], timeOfDay: 'afternoon' }, profile: normal, today: TODAY });
    const names = r.outfits[0]!.items.map((i) => i.name);
    expect(names).not.toEqual(expect.arrayContaining(['빨강 티', '초록 바지']));
  });

  it('어제 입은 옷은 같은 조건이면 뒤로 미룬다', () => {
    const items = [
      item({ category: 'top', name: '어제 입은 티', lastWornAt: '2026-12-22' }),
      item({ category: 'top', name: '안 입은 티' }),
      item({ category: 'bottom', name: '바지' }),
    ];
    const r = recommend({ items, weather: weather({ tempNow: 24, feelsLike: 24, tempMin: 24, tempMax: 24 }), situation: workDay, profile: normal, today: TODAY });
    expect(r.outfits[0]!.items.map((i) => i.name)).toContain('안 입은 티');
  });

  it('메인 1벌 + 대안 최대 2벌, 서로 상의나 하의가 다르다', () => {
    const items = [
      item({ category: 'top', color: 'white' }),
      item({ category: 'top', color: 'gray' }),
      item({ category: 'top', color: 'navy' }),
      item({ category: 'bottom', color: 'black' }),
      item({ category: 'bottom', color: 'denim' }),
    ];
    const r = recommend({ items, weather: weather({ tempNow: 24, feelsLike: 24, tempMin: 24, tempMax: 24 }), situation: workDay, profile: normal, today: TODAY });
    expect(r.outfits.length).toBe(3);
    const keys = r.outfits.map((o) => o.items.filter((i) => i.category === 'top' || i.category === 'bottom').map((i) => i.id).sort().join());
    expect(new Set(keys).size).toBe(3);
  });

  it('아우터가 필요한데 없으면 알려주고, 있는 옷으로라도 추천한다', () => {
    const items = [item({ category: 'top', warmth: 3 }), item({ category: 'bottom', warmth: 3 })];
    const r = recommend({ items, weather: weather({ tempNow: 8, feelsLike: 8, tempMin: 8, tempMax: 8 }), situation: workDay, profile: normal, today: TODAY });
    expect(r.outfits.length).toBe(1);
    expect(r.missing).toContain('outer');
  });

  it('추천 이유는 한국어 문장으로 기온과 일정을 설명한다', () => {
    const items = [item({ category: 'top' }), item({ category: 'bottom' })];
    const r = recommend({ items, weather: weather({ tempNow: 24, feelsLike: 24, tempMin: 24, tempMax: 24 }), situation: workDay, profile: normal, today: TODAY });
    const text = r.outfits[0]!.reasons.join(' ');
    expect(text).toMatch(/24°C/);
    expect(text).toMatch(/출근/);
  });

  it('회귀: 샘플 옷장 + 체감 3°C → 메인·대안 모두 반팔·반바지가 아니고 아우터가 있다', () => {
    const items = sampleItems();
    const w = weather({ tempNow: 5, feelsLike: 3, tempMin: 1, tempMax: 9 });
    for (const timeOfDay of ['morning', 'afternoon', 'evening', 'all_day'] as const) {
      const r = recommend({ items, weather: w, situation: { activities: ['work'], timeOfDay }, profile: normal, today: TODAY });
      expect(r.outfits.length).toBeGreaterThan(0);
      for (const o of r.outfits) {
        const top = o.items.find((i) => i.category === 'top')!;
        const bottom = o.items.find((i) => i.category === 'bottom')!;
        expect(top.warmth).toBeGreaterThanOrEqual(2);
        expect(bottom.warmth).toBeGreaterThanOrEqual(2);
        expect(o.items.some((i) => i.category === 'outer')).toBe(true);
      }
    }
  });

  it('추운 날 얇은 상의밖에 없으면 경고 팁을 준다', () => {
    const items = [item({ category: 'top', name: '반팔', warmth: 1 }), item({ category: 'bottom', warmth: 3 })];
    const r = recommend({ items, weather: weather({ tempNow: 3, feelsLike: 3, tempMin: 3, tempMax: 3 }), situation: workDay, profile: normal, today: TODAY });
    expect(r.tips.join(' ')).toMatch(/얇/);
  });

  it('일교차가 크면 겉옷 팁을 준다', () => {
    const items = [item({ category: 'top' }), item({ category: 'bottom' })];
    const r = recommend({ items, weather: weather({ tempMin: 8, tempMax: 20, tempNow: 14, feelsLike: 14 }), situation: workDay, profile: normal, today: TODAY });
    expect(r.tips.join(' ')).toContain('일교차');
  });
});
