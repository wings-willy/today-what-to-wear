/**
 * 사진 처리 (브라우저 안에서만): 리사이즈 → JPEG data URL, 대표 색 추출.
 * 외부 업로드·AI 모델 없음.
 */
import { dominantColor } from './color';
import type { ColorName } from './types';

export interface ProcessedPhoto {
  dataUrl: string;
  color: ColorName;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('사진을 읽지 못했어요'));
    };
    img.src = url;
  });
}

/** 긴 변을 maxSide로 줄여 저장 용량을 작게 유지 (한 장 약 30~60KB) */
export async function processPhoto(file: File, maxSide = 480): Promise<ProcessedPhoto> {
  const img = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('이 브라우저에서는 사진 처리를 할 수 없어요');
  ctx.drawImage(img, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  return { dataUrl: canvas.toDataURL('image/jpeg', 0.8), color: dominantColor(pixels, w, h) };
}
