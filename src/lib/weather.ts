/**
 * 날씨: Open-Meteo (https://open-meteo.com) — API 키·가입 없이 쓰는 공개 API.
 * Mock 모드(VITE_MOCK_MODE=true)에서는 네트워크를 쓰지 않는다.
 */
import { distanceKm, findLocalCities, nearestCity } from './places';
import type { Place, Weather } from './types';

type FetchLike = (input: string) => Promise<Response>;

export const DEFAULT_PLACE: Place = { city: '서울', lat: 37.5665, lon: 126.978 };

export function isMockMode(): boolean {
  return import.meta.env.VITE_MOCK_MODE === 'true';
}

/** WMO weather code → 한국어 */
export function describeWeatherCode(code: number): string {
  if (code === 0) return '맑음';
  if (code <= 2) return '구름 조금';
  if (code === 3) return '흐림';
  if (code === 45 || code === 48) return '안개';
  if (code >= 51 && code <= 57) return '이슬비';
  if (code >= 61 && code <= 67) return '비';
  if (code >= 71 && code <= 77) return '눈';
  if (code >= 80 && code <= 82) return '소나기';
  if (code === 85 || code === 86) return '눈 소나기';
  if (code >= 95) return '뇌우';
  return '알 수 없음';
}

export function weatherEmoji(code: number): string {
  if (code === 0) return '☀️';
  if (code <= 2) return '🌤️';
  if (code === 3) return '☁️';
  if (code === 45 || code === 48) return '🌫️';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return '❄️';
  if (code >= 95) return '⛈️';
  if (code >= 51) return '🌧️';
  return '🌡️';
}

interface OpenMeteoResponse {
  current?: { temperature_2m: number; apparent_temperature: number; weather_code: number; wind_speed_10m: number };
  daily?: { temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: Array<number | null> };
}

export async function fetchWeather(place: Place, fetchImpl: FetchLike = (u) => fetch(u)): Promise<Weather> {
  const params = new URLSearchParams({
    latitude: String(place.lat),
    longitude: String(place.lon),
    current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '1',
  });
  const res = await fetchImpl(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!res.ok) throw new Error(`날씨 정보를 불러오지 못했어요 (HTTP ${res.status})`);
  const body = (await res.json()) as OpenMeteoResponse;
  if (!body.current || !body.daily) throw new Error('날씨 응답 형식이 예상과 달라요');
  const cur = body.current;
  const code = cur.weather_code;
  return {
    city: place.city,
    tempNow: Math.round(cur.temperature_2m),
    feelsLike: Math.round(cur.apparent_temperature),
    tempMin: Math.round(body.daily.temperature_2m_min[0] ?? cur.temperature_2m),
    tempMax: Math.round(body.daily.temperature_2m_max[0] ?? cur.temperature_2m),
    precipProb: body.daily.precipitation_probability_max[0] ?? 0,
    condition: describeWeatherCode(code),
    code,
    windSpeed: Math.round((cur.wind_speed_10m / 3.6) * 10) / 10,
    source: 'open-meteo',
    fetchedAt: new Date().toISOString(),
  };
}

export interface CityResult extends Place {
  label: string;
}

interface GeoResponse {
  results?: Array<{
    name: string; latitude: number; longitude: number;
    country?: string; admin1?: string; feature_code?: string; population?: number;
  }>;
}

/** 지형(산·하천 등)이 아닌 사람이 사는 곳인지 (GeoNames feature code: PPL*) */
function isPopulatedPlace(code: string | undefined): boolean {
  return code === undefined || code.startsWith('PPL');
}

async function searchRemote(name: string, fetchImpl: FetchLike): Promise<CityResult[]> {
  const params = new URLSearchParams({ name, count: '10', language: 'ko', format: 'json' });
  const res = await fetchImpl(`https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`);
  if (!res.ok) throw new Error('도시 검색에 실패했어요');
  const body = (await res.json()) as GeoResponse;
  return (body.results ?? [])
    .filter((r) => isPopulatedPlace(r.feature_code))
    .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
    .map((r) => ({
      city: r.name,
      lat: r.latitude,
      lon: r.longitude,
      label: [r.name, [r.admin1, r.country].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
    }));
}

/**
 * 도시 검색: 앱 안의 국내 도시 목록을 먼저, 그다음 Open-Meteo 지오코딩(키 없음).
 * 원격 검색이 실패해도 내장 결과가 있으면 그것만 돌려준다.
 */
export async function searchCity(name: string, fetchImpl: FetchLike = (u) => fetch(u)): Promise<CityResult[]> {
  const local = findLocalCities(name);
  if (isMockMode()) return local; // 테스트 모드: 외부 호출 없이 내장 목록만
  let remote: CityResult[] = [];
  try {
    remote = await searchRemote(name, fetchImpl);
  } catch (e) {
    if (local.length === 0) throw e instanceof Error ? e : new Error('도시 검색에 실패했어요');
  }
  // 내장 도시와 20km 안의 원격 결과는 같은 곳으로 보고 뺀다
  const rest = remote.filter((r) => !local.some((l) => distanceKm(l.lat, l.lon, r.lat, r.lon) < 20));
  return [...local, ...rest].slice(0, 6);
}

export function mockWeather(city = DEFAULT_PLACE.city): Weather {
  return {
    city,
    tempNow: 9,
    feelsLike: 7,
    tempMin: 4,
    tempMax: 12,
    precipProb: 20,
    condition: '맑음',
    code: 0,
    windSpeed: 2.1,
    source: 'mock',
    fetchedAt: new Date().toISOString(),
  };
}

// ── 30분 캐시 (같은 장소는 다시 부르지 않음 → 호출 최소화) ──
const CACHE_KEY = 'cloth.weatherCache';
const CACHE_MS = 30 * 60 * 1000;

function readCache(): { key: string; w: Weather } | null {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as { key: string; w: Weather } | null;
  } catch {
    return null;
  }
}

export async function getWeather(place: Place, fetchImpl?: FetchLike): Promise<Weather> {
  if (isMockMode()) return mockWeather(place.city);
  const key = `${place.lat.toFixed(2)},${place.lon.toFixed(2)}`;
  const cached = readCache();
  if (cached && cached.key === key && Date.now() - Date.parse(cached.w.fetchedAt) < CACHE_MS) {
    return { ...cached.w, city: place.city };
  }
  const w = await fetchWeather(place, fetchImpl);
  localStorage.setItem(CACHE_KEY, JSON.stringify({ key, w }));
  return w;
}

export interface CurrentPlaceResult {
  place: Place;
  /** true면 GPS가 아니라 인터넷 접속(IP) 위치라 대략적 */
  approximate: boolean;
  note: string;
}

interface IpGeo {
  latitude?: string | number;
  longitude?: string | number;
  city?: string | null;
}

function gpsPosition(geo: Geolocation | undefined): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!geo) {
      reject(new Error('no geolocation'));
      return;
    }
    geo.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(new Error(err.message || 'geolocation failed')),
      { timeout: 8_000, maximumAge: 30 * 60 * 1000 },
    );
  });
}

function nameFor(lat: number, lon: number, fallback: string): string {
  return nearestCity(lat, lon)?.city ?? fallback;
}

/**
 * 현재 위치: ① 브라우저 GPS/Wi-Fi 위치 → ② 실패하면 인터넷 접속 위치(geojs.io, 키 없음, 대략적).
 * 도시 이름은 내장 국내 도시 목록에서 가장 가까운 곳으로 붙인다.
 */
export async function getCurrentPlace(opts: { geo?: Geolocation; fetchImpl?: FetchLike } = {}): Promise<CurrentPlaceResult> {
  const geo = 'geo' in opts ? opts.geo : typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
  const fetchImpl = opts.fetchImpl ?? ((u: string) => fetch(u));
  if (isMockMode() && !opts.fetchImpl) {
    return { place: { ...DEFAULT_PLACE }, approximate: true, note: '테스트 모드: 위치를 서울로 가정했어요.' };
  }
  try {
    const { lat, lon } = await gpsPosition(geo);
    return { place: { city: nameFor(lat, lon, '현재 위치'), lat, lon }, approximate: false, note: '' };
  } catch {
    /* 권한 거부·시간 초과 → 대략 위치로 */
  }
  try {
    const res = await fetchImpl('https://get.geojs.io/v1/ip/geo.json');
    if (!res.ok) throw new Error(String(res.status));
    const ip = (await res.json()) as IpGeo;
    const lat = Number(ip.latitude);
    const lon = Number(ip.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('no coords');
    const city = nameFor(lat, lon, ip.city ?? '현재 위치 근처');
    return {
      place: { city, lat, lon },
      approximate: true,
      note: `브라우저 위치 권한이 없어 인터넷 접속 위치로 대략 찾았어요 (${city} 근처). 다르면 도시를 검색해 주세요.`,
    };
  } catch {
    throw new Error('위치를 찾지 못했어요. 주소창 왼쪽 자물쇠 → 위치 허용을 켜거나, 도시 이름으로 검색해 주세요.');
  }
}

const PLACE_KEY = 'cloth.place';

export function loadPlace(): Place {
  try {
    const p = JSON.parse(localStorage.getItem(PLACE_KEY) ?? 'null') as Place | null;
    if (p && typeof p.lat === 'number' && typeof p.lon === 'number') return p;
  } catch {
    /* 무시 */
  }
  return DEFAULT_PLACE;
}

export function savePlace(p: Place): void {
  localStorage.setItem(PLACE_KEY, JSON.stringify(p));
}
