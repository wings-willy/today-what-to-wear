import { describe, it, expect, vi } from 'vitest';
import { fetchWeather, searchCity, describeWeatherCode, mockWeather } from '../src/lib/weather';

const openMeteoSample = {
  current: { temperature_2m: 3.4, apparent_temperature: -0.6, weather_code: 61, wind_speed_10m: 12.6 },
  daily: {
    temperature_2m_max: [6.2],
    temperature_2m_min: [-1.8],
    precipitation_probability_max: [70],
  },
};

function okFetch(body: unknown) {
  return vi.fn().mockResolvedValue({ ok: true, json: async () => body } as Response);
}

describe('fetchWeather (Open-Meteo, 키 없음)', () => {
  it('응답을 앱 날씨 형식으로 바꾼다', async () => {
    const f = okFetch(openMeteoSample);
    const w = await fetchWeather({ lat: 37.57, lon: 126.98, city: '서울' }, f);
    expect(w).toMatchObject({
      city: '서울', tempNow: 3, feelsLike: -1, tempMin: -2, tempMax: 6,
      precipProb: 70, condition: '비', code: 61, source: 'open-meteo',
    });
    expect(w.windSpeed).toBeCloseTo(3.5, 1); // km/h → m/s
    const url = String(f.mock.calls[0]![0]);
    expect(url).toContain('api.open-meteo.com');
    expect(url).not.toMatch(/key|appid/i);
  });

  it('실패하면 에러를 던진다', async () => {
    const f = vi.fn().mockResolvedValue({ ok: false, status: 500 } as Response);
    await expect(fetchWeather({ lat: 0, lon: 0, city: 'x' }, f)).rejects.toThrow('날씨');
  });
});

describe('searchCity', () => {
  it('도시 이름으로 좌표를 찾는다', async () => {
    const f = okFetch({ results: [{ name: '부산', latitude: 35.1, longitude: 129.04, country: '대한민국', admin1: '부산광역시' }] });
    const r = await searchCity('부산', f);
    expect(r[0]).toEqual({ city: '부산', lat: 35.1, lon: 129.04, label: '부산 · 부산광역시, 대한민국' });
  });
  it('결과가 없으면 빈 배열', async () => {
    const r = await searchCity('없는도시', okFetch({}));
    expect(r).toEqual([]);
  });
});

describe('describeWeatherCode', () => {
  it.each([[0, '맑음'], [2, '구름 조금'], [45, '안개'], [63, '비'], [73, '눈'], [95, '뇌우']])('%i → %s', (c, s) => {
    expect(describeWeatherCode(c)).toBe(s);
  });
});

describe('mockWeather', () => {
  it('네트워크 없이 고정 날씨를 준다', () => {
    expect(mockWeather('서울').source).toBe('mock');
  });
});
