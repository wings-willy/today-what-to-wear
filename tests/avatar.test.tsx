import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { OutfitAvatar } from '../src/components/OutfitAvatar';
import { ClothingIcon } from '../src/components/ClothingIcon';
import type { ClothingItem } from '../src/lib/types';

let n = 0;
function item(p: Partial<ClothingItem> & Pick<ClothingItem, 'category'>): ClothingItem {
  n += 1;
  return { id: `a${n}`, name: `옷${n}`, color: 'navy', warmth: 3, formality: 3, waterproof: false, wearCount: 0, createdAt: '', ...p };
}

describe('ClothingIcon — 두께에 맞는 모양', () => {
  it.each([
    [1, 'short-sleeve'],
    [2, 'long-sleeve'],
    [4, 'knit'],
  ] as const)('상의 두께 %i → %s', (warmth, shape) => {
    const { container } = render(<ClothingIcon item={item({ category: 'top', warmth })} />);
    expect(container.querySelector('svg')!.dataset.shape).toBe(shape);
  });
  it('하의 두께 1은 반바지, 그 외 긴바지', () => {
    const a = render(<ClothingIcon item={item({ category: 'bottom', warmth: 1 })} />);
    expect(a.container.querySelector('svg')!.dataset.shape).toBe('shorts');
    const b = render(<ClothingIcon item={item({ category: 'bottom', warmth: 3 })} />);
    expect(b.container.querySelector('svg')!.dataset.shape).toBe('pants');
  });
  it('아우터 두께 5는 패딩', () => {
    const { container } = render(<ClothingIcon item={item({ category: 'outer', warmth: 5 })} />);
    expect(container.querySelector('svg')!.dataset.shape).toBe('padding');
  });
});

describe('OutfitAvatar — 옷을 입은 모습', () => {
  it('설명(aria-label)에 입은 옷과 소매 길이가 들어간다', () => {
    const { getByRole } = render(
      <OutfitAvatar items={[item({ category: 'top', name: '네이비 니트', warmth: 4 }), item({ category: 'bottom', name: '슬랙스', color: 'black' })]} />,
    );
    const img = getByRole('img');
    expect(img.getAttribute('aria-label')).toMatch(/네이비 니트\(긴팔\)/);
    expect(img.getAttribute('aria-label')).toMatch(/슬랙스\(긴바지\)/);
  });

  it('반팔은 짧은 소매, 니트는 긴 소매로 그린다', () => {
    const short = render(<OutfitAvatar items={[item({ category: 'top', warmth: 1 })]} />);
    expect(short.container.querySelector('[data-part="top"]')!.getAttribute('data-sleeve')).toBe('short');
    const long = render(<OutfitAvatar items={[item({ category: 'top', warmth: 4 })]} />);
    expect(long.container.querySelector('[data-part="top"]')!.getAttribute('data-sleeve')).toBe('long');
  });

  it('코트(두께 4)는 길게, 자켓(두께 3)은 짧게', () => {
    const coat = render(<OutfitAvatar items={[item({ category: 'outer', warmth: 4 })]} />);
    expect(coat.container.querySelector('[data-part="outer"]')!.getAttribute('data-length')).toBe('long');
    const jacket = render(<OutfitAvatar items={[item({ category: 'outer', warmth: 3 })]} />);
    expect(jacket.container.querySelector('[data-part="outer"]')!.getAttribute('data-length')).toBe('short');
  });

  it('옷 색을 칠하고, 사진이 있으면 사진 무늬로 채운다', () => {
    const { container } = render(
      <OutfitAvatar items={[item({ category: 'top', color: 'red' }), item({ category: 'bottom', photo: 'data:image/jpeg;base64,AAAA' })]} />,
    );
    expect(container.querySelector('[data-part="top"] path')!.getAttribute('fill')).toBe('#d33a32');
    expect(container.querySelector('[data-part="bottom"] path')!.getAttribute('fill')).toMatch(/^url\(#/);
    expect(container.querySelector('pattern image')!.getAttribute('href')).toBe('data:image/jpeg;base64,AAAA');
  });
});
