import type { ClothingItem } from '../lib/types';
import { ClothingIcon } from './ClothingIcon';

/** 사진이 있으면 사진, 없으면 종류·두께에 맞는 옷 모양에 색을 칠한 아이콘 */
export function ItemThumb({ item, size = 64 }: { item: ClothingItem; size?: number }) {
  if (item.photo) {
    return <img className="thumb" src={item.photo} alt="" width={size} height={size} style={{ width: size, height: size }} />;
  }
  return (
    <div className="thumb icon-box" aria-hidden="true" style={{ width: size, height: size }}>
      <ClothingIcon item={item} size={size * 0.8} />
    </div>
  );
}
