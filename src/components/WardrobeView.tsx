import { useState, type FormEvent } from 'react';
import { COLOR_INFO, COLOR_NAMES } from '../lib/color';
import { newId } from '../lib/date';
import { processPhoto } from '../lib/image';
import { shapeLabel } from '../lib/garment';
import { sampleItems, skirtSampleItems } from '../lib/samples';
import {
  CATEGORIES, CATEGORY_LABELS, SKIRT_FIT_LABELS, SKIRT_LENGTH_LABELS,
  type Category, type ClothingItem, type ColorName, type Level, type SkirtFit, type SkirtLength, type SkirtSpec,
} from '../lib/types';
import { ItemThumb } from './ItemThumb';

export const WARMTH_HINT: Record<Level, string> = {
  1: '매우 얇음 (반팔·린넨·반바지)',
  2: '얇음 (긴팔티·셔츠·가디건)',
  3: '보통 (맨투맨·니트·자켓·청바지)',
  4: '두꺼움 (두꺼운 니트·울 코트)',
  5: '매우 두꺼움 (패딩·기모)',
};

export const FORMALITY_HINT: Record<Level, string> = {
  1: '운동복·홈웨어',
  2: '캐주얼',
  3: '깔끔한 캐주얼',
  4: '비즈니스',
  5: '정장',
};

const LEVELS: Level[] = [1, 2, 3, 4, 5];

interface Draft {
  name: string;
  category: Category;
  color: ColorName;
  warmth: Level;
  formality: Level;
  waterproof: boolean;
  photo?: string;
  /** 하의일 때 바지인지 치마인지 */
  bottomKind: 'pants' | 'skirt';
  skirt: SkirtSpec;
}

const EMPTY: Draft = {
  name: '', category: 'top', color: 'black', warmth: 3, formality: 3, waterproof: false,
  bottomKind: 'pants', skirt: { length: 'knee', fit: 'a' },
};

/** 폼 입력 → 저장할 옷 정보 (치마 정보는 치마·원피스일 때만 남긴다) */
function fromDraft({ bottomKind, skirt, ...rest }: Draft): Omit<ClothingItem, 'id' | 'wearCount' | 'createdAt'> {
  const hasSkirt = rest.category === 'dress' || (rest.category === 'bottom' && bottomKind === 'skirt');
  return hasSkirt ? { ...rest, skirt } : rest;
}

function AddItemForm({ onSave, onCancel }: { onSave: (d: Draft) => void; onCancel: () => void }) {
  const [d, setD] = useState<Draft>(EMPTY);
  const [photoNote, setPhotoNote] = useState('');

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    try {
      const { dataUrl, color } = await processPhoto(file);
      setD((prev) => ({ ...prev, photo: dataUrl, color }));
      setPhotoNote(`사진에서 찾은 색: ${COLOR_INFO[color].label} — 다르면 아래에서 바꿔 주세요.`);
    } catch (e) {
      setPhotoNote(e instanceof Error ? e.message : '사진을 처리하지 못했어요');
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.name.trim()) return;
    onSave({ ...d, name: d.name.trim() });
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h3>새 옷 등록</h3>
      <label className="field">
        <span>사진 (선택)</span>
        <input type="file" accept="image/*" capture="environment" onChange={(e) => void onPhoto(e.target.files?.[0])} />
      </label>
      {d.photo && <img className="preview" src={d.photo} alt="등록할 옷 사진 미리보기" />}
      {photoNote && <p className="hint">{photoNote}</p>}

      <label className="field">
        <span>이름</span>
        <input required value={d.name} placeholder="예: 네이비 니트" onChange={(e) => setD({ ...d, name: e.target.value })} />
      </label>

      <label className="field">
        <span>종류</span>
        <select value={d.category} onChange={(e) => setD({ ...d, category: e.target.value as Category })}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
      </label>

      {d.category === 'bottom' && (
        <label className="field">
          <span>하의 모양</span>
          <select value={d.bottomKind} onChange={(e) => setD({ ...d, bottomKind: e.target.value as Draft['bottomKind'] })}>
            <option value="pants">바지</option>
            <option value="skirt">치마</option>
          </select>
        </label>
      )}
      {(d.category === 'dress' || (d.category === 'bottom' && d.bottomKind === 'skirt')) && (
        <div className="row">
          <label className="field">
            <span>치마 길이</span>
            <select value={d.skirt.length} onChange={(e) => setD({ ...d, skirt: { ...d.skirt, length: e.target.value as SkirtLength } })}>
              {Object.entries(SKIRT_LENGTH_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="field">
            <span>치마 라인</span>
            <select value={d.skirt.fit} onChange={(e) => setD({ ...d, skirt: { ...d.skirt, fit: e.target.value as SkirtFit } })}>
              {Object.entries(SKIRT_FIT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
      )}

      <fieldset className="field">
        <legend>색</legend>
        <div className="colors">
          {COLOR_NAMES.map((c) => (
            <button
              key={c}
              type="button"
              className={`color-dot${d.color === c ? ' on' : ''}`}
              style={{ background: COLOR_INFO[c].hex }}
              aria-label={COLOR_INFO[c].label}
              aria-pressed={d.color === c}
              title={COLOR_INFO[c].label}
              onClick={() => setD({ ...d, color: c })}
            />
          ))}
        </div>
        <p className="hint">선택: {COLOR_INFO[d.color].label}</p>
      </fieldset>

      <label className="field">
        <span>두께</span>
        <select value={d.warmth} onChange={(e) => setD({ ...d, warmth: Number(e.target.value) as Level })}>
          {LEVELS.map((l) => (
            <option key={l} value={l}>{l} · {WARMTH_HINT[l]}</option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>격식</span>
        <select value={d.formality} onChange={(e) => setD({ ...d, formality: Number(e.target.value) as Level })}>
          {LEVELS.map((l) => (
            <option key={l} value={l}>{l} · {FORMALITY_HINT[l]}</option>
          ))}
        </select>
      </label>

      <label className="check">
        <input type="checkbox" checked={d.waterproof} onChange={(e) => setD({ ...d, waterproof: e.target.checked })} />
        방수 (비 오는 날 우선 추천)
      </label>

      <div className="row">
        <button type="submit" className="primary">저장</button>
        <button type="button" onClick={onCancel}>취소</button>
      </div>
    </form>
  );
}

interface Props {
  items: ClothingItem[];
  onChange: (items: ClothingItem[]) => Promise<void>;
}

export function WardrobeView({ items, onChange }: Props) {
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [adding, setAdding] = useState(false);

  const shown = filter === 'all' ? items : items.filter((i) => i.category === filter);

  async function save(d: Draft) {
    const item: ClothingItem = { ...fromDraft(d), id: newId(), wearCount: 0, createdAt: new Date().toISOString() };
    await onChange([item, ...items]);
    setAdding(false);
  }

  async function remove(item: ClothingItem) {
    if (!window.confirm(`'${item.name}'을(를) 옷장에서 지울까요?`)) return;
    await onChange(items.filter((i) => i.id !== item.id));
  }

  return (
    <section>
      <div className="row between">
        <h2>내 옷장 <small>{items.length}벌</small></h2>
        {!adding && <button className="primary" onClick={() => setAdding(true)}>+ 옷 추가</button>}
      </div>

      {adding && <AddItemForm onSave={(d) => void save(d)} onCancel={() => setAdding(false)} />}

      {items.length === 0 && !adding && (
        <div className="card empty">
          <p>아직 등록한 옷이 없어요. 사진은 선택이고, 이름·종류·색만 넣어도 추천이 돼요.</p>
          <button onClick={() => void onChange(sampleItems())}>샘플 옷 14벌 넣어 보기</button>
        </div>
      )}
      {!adding && !items.some((i) => i.id.startsWith('sample-skirt')) && (
        <p className="hint">
          <button className="ghost" onClick={() => void onChange([...items, ...skirtSampleItems()])}>
            치마·원피스 샘플 9벌 더 넣기
          </button>
        </p>
      )}

      {items.length > 0 && (
        <div className="tabs" role="group" aria-label="카테고리 필터">
          {(['all', ...CATEGORIES] as const).map((c) => (
            <button key={c} className={filter === c ? 'on' : ''} aria-pressed={filter === c} onClick={() => setFilter(c)}>
              {c === 'all' ? '전체' : CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>
      )}

      <ul className="grid">
        {shown.map((item) => (
          <li key={item.id} className="card item">
            <ItemThumb item={item} size={72} />
            <div className="item-body">
              <strong>{item.name}</strong>
              <span className="meta">
                {CATEGORY_LABELS[item.category]}{item.skirt ? ` (${shapeLabel(item)} · ${SKIRT_FIT_LABELS[item.skirt.fit]})` : ''} · {COLOR_INFO[item.color].label} · 두께 {item.warmth} · 격식 {item.formality}
                {item.waterproof ? ' · 방수' : ''}
              </span>
              <span className="meta">{item.wearCount > 0 ? `${item.wearCount}번 입음 · 마지막 ${item.lastWornAt ?? ''}` : '아직 안 입음'}</span>
            </div>
            <button className="ghost" aria-label={`${item.name} 삭제`} onClick={() => void remove(item)}>삭제</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
