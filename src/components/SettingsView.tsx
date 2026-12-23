import { useState } from 'react';
import { sampleItems } from '../lib/samples';
import { exportData, importData } from '../lib/storage';
import { AVATAR_LABELS, DEFAULT_AVATAR, type AvatarStyle, type Profile } from '../lib/types';
import { OutfitAvatar } from './OutfitAvatar';

// 미리보기용 코디: 샘플 옷장의 셔츠·면바지·트렌치·운동화
const PREVIEW = sampleItems(new Date(0)).filter((i) => ['옥스포드 셔츠', '베이지 면바지', '트렌치 코트', '흰 운동화'].includes(i.name));

const AVATAR_FIELDS: Array<{ key: keyof AvatarStyle; label: string }> = [
  { key: 'body', label: '성별' },
  { key: 'build', label: '체형' },
  { key: 'hair', label: '머리' },
  { key: 'skin', label: '피부색' },
];

interface Props {
  profile: Profile;
  onProfileChange: (p: Profile) => void;
  onImported: () => void;
}

const SENSITIVITY: Array<{ value: Profile['coldSensitivity']; label: string }> = [
  { value: -1, label: '더위를 많이 타요' },
  { value: 0, label: '보통이에요' },
  { value: 1, label: '추위를 많이 타요' },
];

export function SettingsView({ profile, onProfileChange, onImported }: Props) {
  const [msg, setMsg] = useState('');
  const avatar = profile.avatar ?? DEFAULT_AVATAR;

  async function download() {
    const blob = new Blob([await exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `today-what-to-wear-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg('백업 파일을 저장했어요.');
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    try {
      const n = await importData(await file.text());
      setMsg(`옷 ${n}벌을 불러왔어요.`);
      onImported();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : '불러오지 못했어요');
    }
  }

  return (
    <section>
      <h2>설정</h2>
      <fieldset className="card field">
        <legend>추위 민감도</legend>
        <p className="hint">추위를 많이 타면 실제보다 3°C 추운 날씨로 보고 추천해요.</p>
        {SENSITIVITY.map((s) => (
          <label key={s.value} className="check">
            <input
              type="radio"
              name="cold"
              checked={profile.coldSensitivity === s.value}
              onChange={() => onProfileChange({ ...profile, coldSensitivity: s.value })}
            />
            {s.label}
          </label>
        ))}
      </fieldset>

      <div className="card">
        <h3>마네킹 모습</h3>
        <p className="hint">추천 화면에서 옷을 입혀 보여 줄 사람 모습이에요.</p>
        <div className="avatar-settings">
          <OutfitAvatar items={PREVIEW} avatar={avatar} height={240} />
          <div>
            {AVATAR_FIELDS.map(({ key, label }) => (
              <label key={key} className="field">
                <span>{label}</span>
                <select
                  value={avatar[key]}
                  onChange={(e) => onProfileChange({ ...profile, avatar: { ...avatar, [key]: e.target.value } as AvatarStyle })}
                >
                  {Object.entries(AVATAR_LABELS[key]).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h3>데이터</h3>
        <p className="hint">
          옷장과 사진은 이 브라우저(IndexedDB)에만 저장되고 어디로도 보내지 않아요. 브라우저 데이터를 지우면 사라지니,
          가끔 백업 파일로 내보내 두세요. 다른 기기로 옮길 때도 백업 파일을 쓰면 돼요.
        </p>
        <div className="row">
          <button onClick={() => void download()}>백업 파일로 내보내기</button>
          <label className="button-like">
            백업 불러오기
            <input type="file" accept="application/json" hidden onChange={(e) => void upload(e.target.files?.[0])} />
          </label>
        </div>
        {msg && <p className="ok" role="status">{msg}</p>}
      </div>

      <div className="card">
        <h3>이 앱이 추천하는 방식</h3>
        <p className="hint">
          AI API를 부르지 않고, 정해진 규칙으로 점수를 매겨요: 기온별 옷 두께 표, 일정별 격식, 색 조합(기본색 + 포인트 한 색),
          비 소식이면 방수 옷, 어제 입은 옷은 뒤로. 그래서 비용이 들지 않는 대신, 옷의 두께·격식·색은 직접 골라 줘야 해요.
        </p>
      </div>
    </section>
  );
}
