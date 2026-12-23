import { describe, it, expect, vi } from 'vitest';
import { findLocalCities, nearestCity } from '../src/lib/places';
import { searchCity, getCurrentPlace } from '../src/lib/weather';

function okFetch(body: unknown) {
  return vi.fn().mockResolvedValue({ ok: true, json: async () => body } as Response);
}

describe('국내 도시 내장 목록', () => {
  it.each(['서울', '서울시', '서울특별시', '부산광역시', '김천'])('%s → 찾는다', (q) => {
    expect(findLocalCities(q).length).toBeGreaterThan(0);
  });
  it('부산은 산(충주)이 아니라 부산광역시 좌표', () => {
    const [busan] = findLocalCities('부산');
    expect(busan!.lat).toBeCloseTo(35.18, 1);
    expect(busan!.lon).toBeCloseTo(129.08, 1);
  });
  it('좌표에서 가장 가까운 도시 이름', () => {
    expect(nearestCity(37.5112, 126.9741)?.city).toBe('서울');
    expect(nearestCity(35.16, 129.06)?.city).toBe('부산');
    expect(nearestCity(0, 0)).toBeNull(); // 국내 도시와 멀면 이름 없음
  });
});

describe('searchCity', () => {
  it('"서울"은 Open-Meteo가 못 찾아도 내장 목록으로 찾는다', async () => {
    const r = await searchCity('서울', okFetch({}));
    expect(r[0]!.city).toBe('서울');
  });

  it('원격 결과에서 산·하천 같은 지형은 빼고, 인구 많은 곳을 먼저', async () => {
    const f = okFetch({
      results: [
        { name: '부산', latitude: 37.04, longitude: 128.07, feature_code: 'MT', country: '대한민국', admin1: '충청북도' },
        { name: 'Paris', latitude: 48.85, longitude: 2.35, feature_code: 'PPLC', population: 2138551, country: '프랑스' },
        { name: 'Paris', latitude: 33.66, longitude: -95.55, feature_code: 'PPLA2', population: 24171, country: '미국' },
      ],
    });
    const r = await searchCity('파리', f);
    expect(r.map((x) => x.lat)).toEqual([48.85, 33.66]);
  });

  it('내장 목록과 원격 결과가 같은 곳이면 한 번만', async () => {
    const f = okFetch({ results: [{ name: '부산광역시', latitude: 35.1, longitude: 129.03, feature_code: 'PPLA', population: 3285147, country: '대한민국' }] });
    const r = await searchCity('부산', f);
    expect(r.filter((x) => Math.abs(x.lat - 35.1) < 0.2)).toHaveLength(1);
  });

  it('원격 검색이 실패해도 내장 결과는 준다', async () => {
    const f = vi.fn().mockRejectedValue(new Error('offline'));
    const r = await searchCity('대전', f);
    expect(r[0]!.city).toBe('대전');
  });
});

describe('getCurrentPlace', () => {
  const geoOk = { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: 35.16, longitude: 129.06 } } as GeolocationPosition) } as Geolocation;
  const geoDenied = { getCurrentPosition: (_ok: PositionCallback, fail?: PositionErrorCallback | null) => fail?.({ code: 1, message: 'denied' } as GeolocationPositionError) } as Geolocation;

  it('GPS가 되면 가까운 도시 이름을 붙인다', async () => {
    const r = await getCurrentPlace({ geo: geoOk, fetchImpl: okFetch({}) });
    expect(r.place.city).toBe('부산');
    expect(r.approximate).toBe(false);
  });

  it('권한이 거부되면 인터넷 접속 위치(대략)로 대신 찾는다', async () => {
    const f = okFetch({ latitude: '37.5112', longitude: '126.9741', city: null });
    const r = await getCurrentPlace({ geo: geoDenied, fetchImpl: f });
    expect(r.place.city).toBe('서울');
    expect(r.approximate).toBe(true);
    expect(r.note).toMatch(/대략/);
  });

  it('둘 다 실패하면 해결 방법을 알려 준다', async () => {
    const f = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(getCurrentPlace({ geo: geoDenied, fetchImpl: f })).rejects.toThrow(/위치 허용|도시/);
  });
});
