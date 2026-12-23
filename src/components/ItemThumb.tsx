import { COLOR_INFO } from '../lib/color';
import { CATEGORY_EMOJI, type ClothingItem } from '../lib/types';

/** 사진이 있으면 사진, 없으면 색 견본 + 카테고리 이모지 */
export function ItemThumb({ item, size = 64 }: { item: ClothingItem; size?: number }) {
  if (item.photo) {
    return <img className="thumb" src={item.photo} alt="" width={size} height={size} style={{ width: size, height: size }} />;
  }
  return (
    <div
      className="thumb swatch"
      aria-hidden="true"
      style={{ width: size, height: size, background: COLOR_INFO[item.color].hex, fontSize: size * 0.45 }}
    >
      {CATEGORY_EMOJI[item.category]}
    </div>
  );
}
