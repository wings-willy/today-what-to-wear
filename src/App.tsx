import { useCallback, useEffect, useState } from 'react';
import { SettingsView } from './components/SettingsView';
import { TodayView } from './components/TodayView';
import { WardrobeView } from './components/WardrobeView';
import { loadItems, loadProfile, saveItems, saveProfile } from './lib/storage';
import type { ClothingItem, Profile } from './lib/types';

type Tab = 'today' | 'wardrobe' | 'settings';

const TABS: Array<{ id: Tab; label: string; emoji: string }> = [
  { id: 'today', label: '오늘', emoji: '🌤️' },
  { id: 'wardrobe', label: '옷장', emoji: '👕' },
  { id: 'settings', label: '설정', emoji: '⚙️' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [items, setItems] = useState<ClothingItem[]>([]);
  const [profile, setProfile] = useState<Profile>({ coldSensitivity: 0 });

  const reload = useCallback(async () => {
    const [i, p] = await Promise.all([loadItems(), loadProfile()]);
    setItems(i);
    setProfile(p);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function changeItems(next: ClothingItem[]) {
    setItems(next);
    await saveItems(next);
  }

  function changeProfile(p: Profile) {
    setProfile(p);
    void saveProfile(p);
  }

  return (
    <div className="app">
      <header>
        <h1>👗 오늘 뭐 입지</h1>
        <p className="sub">내 옷장 + 오늘 날씨로 고르는 코디 · API 키 없음 · 데이터는 내 브라우저에만</p>
      </header>
      <main>
        {tab === 'today' && <TodayView items={items} profile={profile} onItemsChange={setItems} />}
        {tab === 'wardrobe' && <WardrobeView items={items} onChange={changeItems} />}
        {tab === 'settings' && <SettingsView profile={profile} onProfileChange={changeProfile} onImported={() => void reload()} />}
      </main>
      <nav className="bottom-nav">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <span aria-hidden="true">{t.emoji}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
