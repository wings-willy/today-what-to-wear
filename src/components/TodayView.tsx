import { useEffect, useState, type FormEvent } from 'react';
import { todayString } from '../lib/date';
import { missingMessage, recommend } from '../lib/recommend';
import { markWorn } from '../lib/storage';
import {
  ACTIVITY_LABELS, CATEGORY_LABELS, TIME_LABELS,
  type Activity, type ClothingItem, type Place, type Profile, type Recommendation,
  type Situation, type TimeOfDay, type Weather,
} from '../lib/types';
import {
  getCurrentPlace, getWeather, loadPlace, savePlace, searchCity, weatherEmoji, type CityResult,
} from '../lib/weather';
import { ItemThumb } from './ItemThumb';
import { OutfitAvatar } from './OutfitAvatar';
import { shapeLabel } from '../lib/garment';

function WeatherCard({ weather }: { weather: Weather }) {
  return (
    <div className="card weather" aria-label="오늘 날씨">
      <div className="weather-main">
        <span className="weather-emoji" aria-hidden="true">{weatherEmoji(weather.code)}</span>
        <div>
          <strong className="city">{weather.city}</strong>
          <div className="temp">{weather.tempNow}°C <small>체감 {weather.feelsLike}°C · {weather.condition}</small></div>
        </div>
      </div>
      <div className="meta">
        최저 {weather.tempMin}° / 최고 {weather.tempMax}° · 강수확률 {weather.precipProb}% · 바람 {weather.windSpeed}m/s
      </div>
      <div className="source">{weather.source === 'mock' ? '테스트용 Mock 날씨' : '날씨 제공: Open-Meteo (키 없는 공개 API)'}</div>
    </div>
  );
}

interface Props {
  items: ClothingItem[];
  profile: Profile;
  onItemsChange: (items: ClothingItem[]) => void;
}

export function TodayView({ items, profile, onItemsChange }: Props) {
  const [place, setPlace] = useState<Place>(() => loadPlace());
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherError, setWeatherError] = useState('');
  const [query, setQuery] = useState('');
  const [cities, setCities] = useState<CityResult[]>([]);
  const [situation, setSituation] = useState<Situation>({ activities: [], timeOfDay: 'all_day' });
  const [result, setResult] = useState<Recommendation | null>(null);
  const [notice, setNotice] = useState('');
  const [placeNote, setPlaceNote] = useState('');
  const [busy, setBusy] = useState<'' | 'search' | 'locate'>('');

  useEffect(() => {
    let alive = true;
    setWeather(null); // 장소가 바뀌면 이전 도시 날씨를 지운다
    setWeatherError('');
    getWeather(place)
      .then((w) => alive && setWeather(w))
      .catch((e: unknown) => alive && setWeatherError(e instanceof Error ? e.message : '날씨를 불러오지 못했어요'));
    return () => {
      alive = false;
    };
  }, [place]);

  function choosePlace(p: Place, note = '') {
    setWeatherError('');
    setPlaceNote(note);
    savePlace(p);
    setPlace(p);
    setCities([]);
    setQuery('');
    setResult(null);
  }

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy('search');
    setWeatherError('');
    try {
      const found = await searchCity(query.trim());
      setCities(found);
      if (found.length === 0) setWeatherError('검색 결과가 없어요. 시·군 이름(예: 수원, 김천)이나 영어 이름으로 찾아보세요.');
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : '도시 검색에 실패했어요');
    } finally {
      setBusy('');
    }
  }

  async function useMyLocation() {
    setBusy('locate');
    setWeatherError('');
    try {
      const r = await getCurrentPlace();
      choosePlace(r.place, r.note);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : '위치를 가져오지 못했어요');
    } finally {
      setBusy('');
    }
  }

  function toggle(a: Activity) {
    setSituation((s) => ({
      ...s,
      activities: s.activities.includes(a) ? s.activities.filter((x) => x !== a) : [...s.activities, a],
    }));
  }

  function run() {
    if (!weather) return;
    setNotice('');
    setResult(recommend({ items, weather, situation, profile, today: todayString() }));
  }

  async function wear(outfitItems: ClothingItem[]) {
    const next = await markWorn(outfitItems.map((i) => i.id), todayString());
    onItemsChange(next);
    setNotice('오늘 코디를 기록했어요. 다음 추천에서 같은 옷이 연달아 나오지 않게 반영돼요.');
  }

  return (
    <section>
      <h2>오늘 날씨</h2>
      {weather ? <WeatherCard weather={weather} /> : !weatherError && <div className="card">날씨 불러오는 중…</div>}
      {placeNote && <p className="hint" role="status">{placeNote}</p>}
      {weatherError && <p className="error" role="alert">{weatherError}</p>}

      <form className="row search" onSubmit={(e) => void onSearch(e)}>
        <input aria-label="도시 검색" placeholder="도시 이름 (예: 부산)" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="submit" disabled={busy !== ''}>{busy === 'search' ? '검색 중…' : '검색'}</button>
        <button type="button" disabled={busy !== ''} onClick={() => void useMyLocation()}>
          {busy === 'locate' ? '찾는 중…' : '📍 현재 위치'}
        </button>
      </form>
      {cities.length > 0 && (
        <ul className="city-list">
          {cities.map((c) => (
            <li key={`${c.lat},${c.lon}`}>
              <button type="button" onClick={() => choosePlace(c)}>{c.label}</button>
            </li>
          ))}
        </ul>
      )}

      <h2>오늘 일정</h2>
      <div className="chips" role="group" aria-label="오늘 일정">
        {(Object.keys(ACTIVITY_LABELS) as Activity[]).map((a) => (
          <button key={a} type="button" className={situation.activities.includes(a) ? 'on' : ''} aria-pressed={situation.activities.includes(a)} onClick={() => toggle(a)}>
            {ACTIVITY_LABELS[a].emoji} {ACTIVITY_LABELS[a].label}
          </button>
        ))}
      </div>
      <label className="field inline">
        <span>외출 시간</span>
        <select value={situation.timeOfDay} onChange={(e) => setSituation({ ...situation, timeOfDay: e.target.value as TimeOfDay })}>
          {(Object.keys(TIME_LABELS) as TimeOfDay[]).map((t) => (
            <option key={t} value={t}>{TIME_LABELS[t]}</option>
          ))}
        </select>
      </label>

      <button className="primary big" disabled={!weather} onClick={run}>코디 추천받기</button>

      {result && (
        <div className="results">
          {result.missing.length > 0 && <p className="warn" role="status">{missingMessage(result.missing)}</p>}
          {result.outfits.map((o, idx) => (
            <article key={o.items.map((i) => i.id).join('|')} className={`card outfit${idx === 0 ? ' main' : ''}`} aria-label={idx === 0 ? '추천 1' : `대안 ${idx}`}>
              <h3>{idx === 0 ? '오늘의 추천' : `대안 ${idx}`}</h3>
              <div className="outfit-body">
              <OutfitAvatar items={o.items} avatar={profile.avatar} height={idx === 0 ? 300 : 220} />
              <ul className="outfit-items">
                {o.items.map((i) => (
                  <li key={i.id}>
                    <ItemThumb item={i} size={idx === 0 ? 72 : 56} />
                    <span className="label">{i.category === 'legwear' ? shapeLabel(i) : CATEGORY_LABELS[i.category]}{i.category === 'shoes' || i.category === 'accessory' || i.category === 'legwear' ? '' : ` · ${shapeLabel(i).replace(/ ?원피스$/, '')}`}</span>
                    <span>{i.name}</span>
                  </li>
                ))}
              </ul>
              </div>
              <ul className="reasons">
                {o.reasons.map((r) => <li key={r}>{r}</li>)}
              </ul>
              <button onClick={() => void wear(o.items)}>이걸로 입을래요</button>
            </article>
          ))}
          {result.tips.length > 0 && (
            <div className="card tips">
              <h3>오늘의 팁</h3>
              <ul>{result.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          )}
          {notice && <p className="ok" role="status">{notice}</p>}
        </div>
      )}
    </section>
  );
}
