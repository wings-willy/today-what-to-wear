import { test, expect } from '@playwright/test';

// Mock 모드 빌드(--mode e2e)에서 실행: 외부 API 호출 없음
test('옷 등록 → 오늘 날씨 → 코디 추천 → 착용 기록 → 새로고침 후 유지', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '옷장' }).click();

  for (const [name, cat] of [['흰 셔츠', 'top'], ['청바지', 'bottom'], ['울 코트', 'outer']] as const) {
    await page.getByRole('button', { name: '+ 옷 추가' }).click();
    await page.getByLabel('이름').fill(name);
    await page.getByLabel('종류').selectOption(cat);
    await page.getByRole('button', { name: '저장' }).click();
    await expect(page.getByText(name)).toBeVisible();
  }

  await page.getByRole('button', { name: '오늘' }).click();
  await expect(page.getByText(/서울/)).toBeVisible();
  await page.getByRole('button', { name: /출근/ }).click();
  await page.getByRole('button', { name: '코디 추천받기' }).click();

  const main = page.getByRole('article', { name: '추천 1' });
  await expect(main.getByText('흰 셔츠')).toBeVisible();
  await expect(main.getByText('청바지')).toBeVisible();
  await main.getByRole('button', { name: '이걸로 입을래요' }).click();
  await expect(page.getByText(/기록했어요/)).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: '옷장' }).click();
  await expect(page.getByText('흰 셔츠')).toBeVisible();
  await expect(page.getByText(/1번 입음/).first()).toBeVisible();
});
