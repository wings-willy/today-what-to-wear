import { describe, it, expect } from 'vitest';
import { rgbToColorName, dominantColor, harmonyScore, isNeutral } from '../src/lib/color';

describe('rgbToColorName', () => {
  it.each([
    [[10, 10, 10], 'black'],
    [[250, 250, 250], 'white'],
    [[128, 128, 128], 'gray'],
    [[20, 30, 70], 'navy'],
    [[220, 30, 30], 'red'],
    [[30, 140, 50], 'green'],
    [[230, 210, 170], 'beige'],
    [[100, 60, 30], 'brown'],
    [[240, 220, 40], 'yellow'],
    [[70, 100, 150], 'denim'],
    [[250, 150, 190], 'pink'],
  ] as const)('%j → %s', (rgb, expected) => {
    expect(rgbToColorName(rgb[0], rgb[1], rgb[2])).toBe(expected);
  });
});

describe('dominantColor', () => {
  it('가운데 영역에서 가장 많은 색을 고른다 (흰 배경 무시)', () => {
    const w = 10;
    const h = 10;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const center = x >= 2 && x < 8 && y >= 2 && y < 8;
        const [r, g, b] = center ? [20, 30, 70] : [255, 255, 255];
        data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
      }
    }
    expect(dominantColor(data, w, h)).toBe('navy');
  });
});

describe('harmonyScore', () => {
  it('기본색만 → 안정, 기본색 + 포인트 1색이 가장 높다', () => {
    const neutralOnly = harmonyScore(['black', 'white']);
    const onePoint = harmonyScore(['white', 'denim', 'red']);
    const three = harmonyScore(['red', 'green', 'yellow']);
    expect(onePoint).toBeGreaterThan(neutralOnly);
    expect(neutralOnly).toBeGreaterThan(three);
  });
  it('isNeutral', () => {
    expect(isNeutral('navy')).toBe(true);
    expect(isNeutral('red')).toBe(false);
  });
});
