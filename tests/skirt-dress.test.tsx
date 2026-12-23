import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { recommend, legWarmth } from '../src/lib/recommend';
import { OutfitAvatar } from '../src/components/OutfitAvatar';
import { ClothingIcon } from '../src/components/ClothingIcon';
import { WardrobeView } from '../src/components/WardrobeView';
import { shapeLabel } from '../src/lib/garment';
import { skirtSampleItems } from '../src/lib/samples';
import type { ClothingItem, Weather, Situation, Profile } from '../src/lib/types';

let seq = 0;
function item(p: Partial<ClothingItem> & Pick<ClothingItem, 'category'>): ClothingItem {
  seq += 1;
  return { id: `s${seq}`, name: `${p.category}-${seq}`, color: 'black', warmth: 2, formality: 2, waterproof: false, wearCount: 0, createdAt: '', ...p };
}
function weather(t: number): Weather {
  return { city: '서울', tempNow: t, feelsLike: t, tempMin: t, tempMax: t, precipProb: 0, condition: '맑음', code: 0, windSpeed: 1, source: 'mock', fetchedAt: '' };
}
const work: Situation = { activities: ['work'], timeOfDay: 'all_day' };
const none: Situation = { activities: [], timeOfDay: 'afternoon' };
const normal: Profile = { coldSensitivity: 0 };
const TODAY = '2026-12-23';
const names = (r: ReturnType<typeof recommend>, i = 0) => r.outfits[i]!.items.map((x) => x.name);

describe('legWarmth — 다리 보온', () => {
  it('바지는 두께 그대로, 치마는 길이만큼만, 스타킹·레깅스를 더한다', () => {
    const pants = item({ category: 'bottom', warmth: 3 });
    const mini = item({ category: 'bottom', warmth: 3, skirt: { length: 'mini', fit: 'a' } });
    const long = item({ category: 'bottom', warmth: 3, skirt: { length: 'long', fit: 'h' } });
    const leggings = item({ category: 'legwear', warmth: 3 });
    expect(legWarmth(pants)).toBe(3);
    expect(legWarmth(mini)).toBeLessThan(legWarmth(long));
    expect(legWarmth(mini, leggings)).toBeGreaterThan(legWarmth(mini));
  });
});

describe('추천 — 원피스', () => {
  const dressCloset = [
    item({ category: 'dress', name: '니트 원피스', warmth: 3, formality: 3, color: 'gray', skirt: { length: 'knee', fit: 'h' } }),
    item({ category: 'legwear', name: '살색 스타킹', warmth: 1, color: 'beige' }),
    item({ category: 'legwear', name: '기모 레깅스', warmth: 3, color: 'black' }),
    item({ category: 'outer', name: '울 코트', warmth: 4, formality: 4 }),
    item({ category: 'outer', name: '롱패딩', warmth: 5, formality: 2 }),
  ];

  it('상의·하의가 없어도 원피스로 추천하고, 부족한 칸으로 상의·하의를 말하지 않는다', () => {
    const r = recommend({ items: dressCloset, weather: weather(0), situation: work, profile: normal, today: TODAY });
    expect(r.outfits.length).toBeGreaterThan(0);
    expect(r.missing).not.toContain('top');
    expect(r.missing).not.toContain('bottom');
  });

  it('추운 날 원피스 → 기모 레깅스 + 아우터, 상의·하의는 함께 넣지 않는다', () => {
    const r = recommend({ items: dressCloset, weather: weather(0), situation: work, profile: normal, today: TODAY });
    const main = r.outfits[0]!;
    expect(names(r)).toEqual(expect.arrayContaining(['니트 원피스', '기모 레깅스']));
    expect(main.items.some((i) => i.category === 'outer')).toBe(true);
    expect(main.items.some((i) => i.category === 'top' || i.category === 'bottom')).toBe(false);
    expect(main.reasons.join(' ')).toMatch(/기모 레깅스/);
  });

  it('한겨울 롱 니트 원피스엔 얇은 스타킹보다 기모 레깅스 (치마는 바지보다 다리가 춥다)', () => {
    const items = [
      item({ category: 'dress', name: '롱 니트 원피스', warmth: 4, formality: 3, color: 'gray', skirt: { length: 'long', fit: 'h' } }),
      item({ category: 'legwear', name: '살색 스타킹', warmth: 1, color: 'beige' }),
      item({ category: 'legwear', name: '기모 레깅스', warmth: 3, color: 'black' }),
      item({ category: 'outer', name: '롱패딩', warmth: 5 }),
    ];
    const r = recommend({ items, weather: weather(1), situation: none, profile: normal, today: TODAY });
    expect(names(r)).toContain('기모 레깅스');
  });

  it('출근엔 격식 있는 원피스를 고른다', () => {
    const items = [
      item({ category: 'dress', name: '셔츠 원피스', formality: 4, warmth: 2, skirt: { length: 'knee', fit: 'h' } }),
      item({ category: 'dress', name: '티셔츠 원피스', formality: 1, warmth: 2, skirt: { length: 'knee', fit: 'a' } }),
    ];
    const r = recommend({ items, weather: weather(24), situation: work, profile: normal, today: TODAY });
    expect(names(r)[0]).toBe('셔츠 원피스');
  });

  it('원피스와 상·하의 조합이 함께 있으면 대안에 둘 다 나올 수 있다', () => {
    const items = [
      item({ category: 'dress', name: '원피스', warmth: 2, skirt: { length: 'knee', fit: 'a' } }),
      item({ category: 'top', name: '티', warmth: 2 }),
      item({ category: 'bottom', name: '바지', warmth: 2 }),
    ];
    const r = recommend({ items, weather: weather(21), situation: none, profile: normal, today: TODAY });
    const all = r.outfits.flatMap((o) => o.items.map((i) => i.name));
    expect(all).toEqual(expect.arrayContaining(['원피스', '티', '바지']));
  });
});

describe('추천 — 치마', () => {
  const closet = [
    item({ category: 'top', name: '반팔 블라우스', warmth: 1, formality: 3, color: 'white' }),
    item({ category: 'top', name: '니트', warmth: 4, formality: 3, color: 'navy' }),
    item({ category: 'bottom', name: '플리츠 미디스커트', warmth: 2, formality: 3, color: 'beige', skirt: { length: 'knee', fit: 'pleats' } }),
    item({ category: 'legwear', name: '검정 스타킹', warmth: 1 }),
    item({ category: 'legwear', name: '기모 레깅스', warmth: 3 }),
    item({ category: 'outer', name: '코트', warmth: 4 }),
  ];

  it('따뜻한 날 치마 → 스타킹·레깅스 없이', () => {
    const r = recommend({ items: closet, weather: weather(26), situation: none, profile: normal, today: TODAY });
    expect(names(r)).toEqual(expect.arrayContaining(['반팔 블라우스', '플리츠 미디스커트']));
    expect(r.outfits[0]!.items.some((i) => i.category === 'legwear')).toBe(false);
  });

  it('추운 날 치마 → 스타킹보다 기모 레깅스', () => {
    const r = recommend({ items: closet, weather: weather(0), situation: none, profile: normal, today: TODAY });
    expect(names(r)).toEqual(expect.arrayContaining(['니트', '플리츠 미디스커트', '기모 레깅스', '코트']));
  });

  it('추운 날 치마인데 스타킹·레깅스가 없으면 팁으로 알린다', () => {
    const items = closet.filter((i) => i.category !== 'legwear');
    const r = recommend({ items, weather: weather(0), situation: none, profile: normal, today: TODAY });
    expect(r.tips.join(' ')).toMatch(/레깅스|스타킹/);
  });

  it('바지에는 스타킹·레깅스를 붙이지 않는다', () => {
    const items = [item({ category: 'top', warmth: 4 }), item({ category: 'bottom', name: '청바지', warmth: 3 }), item({ category: 'legwear', warmth: 3 }), item({ category: 'outer', warmth: 5 })];
    const r = recommend({ items, weather: weather(-5), situation: none, profile: normal, today: TODAY });
    for (const o of r.outfits) expect(o.items.some((i) => i.category === 'legwear')).toBe(false);
  });
});

describe('그림 — 치마·원피스', () => {
  it('아이콘 모양과 이름', () => {
    const a = item({ category: 'bottom', skirt: { length: 'mini', fit: 'a' } });
    const p = item({ category: 'bottom', skirt: { length: 'long', fit: 'pleats' } });
    const d = item({ category: 'dress', skirt: { length: 'knee', fit: 'h' } });
    expect(render(<ClothingIcon item={a} />).container.querySelector('svg')!.dataset.shape).toBe('skirt-a');
    expect(render(<ClothingIcon item={p} />).container.querySelector('svg')!.dataset.shape).toBe('skirt-pleats');
    expect(render(<ClothingIcon item={d} />).container.querySelector('svg')!.dataset.shape).toBe('dress');
    expect(shapeLabel(a)).toBe('미니스커트');
    expect(shapeLabel(p)).toBe('롱스커트');
    expect(shapeLabel(d)).toMatch(/원피스/);
  });

  it('치마 길이가 짧을수록 밑단이 위에 있다 (다리가 더 보인다)', () => {
    const hem = (length: 'mini' | 'knee' | 'long') => {
      const { container } = render(<OutfitAvatar items={[item({ category: 'bottom', skirt: { length, fit: 'a' } })]} />);
      const g = container.querySelector('[data-part="bottom"]')!;
      expect(g.getAttribute('data-skirt')).toBe(length);
      return Number(g.getAttribute('data-hem'));
    };
    expect(hem('mini')).toBeLessThan(hem('knee'));
    expect(hem('knee')).toBeLessThan(hem('long'));
  });

  it('원피스는 상의·하의 대신 한 벌로 그리고, 스타킹은 다리 위에 그린다', () => {
    const { container } = render(
      <OutfitAvatar items={[item({ category: 'dress', color: 'red', skirt: { length: 'knee', fit: 'a' } }), item({ category: 'legwear', warmth: 3 })]} />,
    );
    expect(container.querySelector('[data-part="dress"]')).not.toBeNull();
    expect(container.querySelector('[data-part="top"]')).toBeNull();
    const order = [...container.querySelectorAll('[data-part]')].map((e) => e.getAttribute('data-part'));
    expect(order.indexOf('legwear')).toBeGreaterThan(order.indexOf('legs'));
    expect(order.indexOf('dress')).toBeGreaterThan(order.indexOf('legwear'));
    expect(container.querySelector('[data-part="dress"] path')!.getAttribute('fill')).toBe('#d33a32');
  });
});

describe('등록 화면·샘플', () => {
  it('하의에서 치마를 고르면 길이·라인을 정해 저장한다', async () => {
    const user = userEvent.setup();
    let saved: ClothingItem[] = [];
    render(<WardrobeView items={[]} onChange={async (next) => { saved = next; }} />);
    await user.click(screen.getByRole('button', { name: '+ 옷 추가' }));
    await user.type(screen.getByLabelText('이름'), '플리츠 스커트');
    await user.selectOptions(screen.getByLabelText('종류'), 'bottom');
    await user.selectOptions(screen.getByLabelText('하의 모양'), 'skirt');
    await user.selectOptions(screen.getByLabelText('치마 길이'), 'long');
    await user.selectOptions(screen.getByLabelText('치마 라인'), 'pleats');
    await user.click(screen.getByRole('button', { name: '저장' }));
    expect(saved[0]).toMatchObject({ category: 'bottom', skirt: { length: 'long', fit: 'pleats' } });
  });

  it('원피스·스타킹·레깅스도 종류에서 고를 수 있다', async () => {
    const user = userEvent.setup();
    render(<WardrobeView items={[]} onChange={async () => {}} />);
    await user.click(screen.getByRole('button', { name: '+ 옷 추가' }));
    const options = [...(screen.getByLabelText('종류') as HTMLSelectElement).options].map((o) => o.textContent);
    expect(options).toEqual(expect.arrayContaining(['원피스', '스타킹·레깅스']));
  });

  it('치마·원피스 샘플에 치마, 원피스, 스타킹·레깅스가 들어 있다', () => {
    const s = skirtSampleItems();
    expect(s.some((i) => i.category === 'dress')).toBe(true);
    expect(s.some((i) => i.category === 'bottom' && i.skirt)).toBe(true);
    expect(s.some((i) => i.category === 'legwear')).toBe(true);
  });
});
