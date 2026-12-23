import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App';
import { clearAllForTest, loadItems } from '../src/lib/storage';

beforeEach(async () => {
  vi.stubEnv('VITE_MOCK_MODE', 'true');
  localStorage.clear();
  await clearAllForTest();
});

async function addClothing(user: ReturnType<typeof userEvent.setup>, name: string, category: string) {
  await user.click(screen.getByRole('button', { name: '+ 옷 추가' }));
  await user.type(screen.getByLabelText('이름'), name);
  await user.selectOptions(screen.getByLabelText('종류'), category);
  await user.click(screen.getByRole('button', { name: '저장' }));
  await screen.findByText(name);
}

describe('핵심 흐름: 옷 등록 → 오늘 날씨 → 코디 추천', () => {
  it('직접 등록한 옷으로 추천을 받는다', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '옷장' }));
    await addClothing(user, '흰 셔츠', 'top');
    await addClothing(user, '네이비 슬랙스', 'bottom');
    await addClothing(user, '트렌치 코트', 'outer');
    expect(await loadItems()).toHaveLength(3);

    await user.click(screen.getByRole('button', { name: '오늘' }));
    expect(await screen.findByText(/서울/)).toBeInTheDocument(); // Mock 날씨
    await user.click(screen.getByRole('button', { name: /출근/ }));
    await user.click(screen.getByRole('button', { name: '코디 추천받기' }));

    const main = await screen.findByRole('article', { name: '추천 1' });
    expect(within(main).getByText('흰 셔츠')).toBeInTheDocument();
    expect(within(main).getByText('네이비 슬랙스')).toBeInTheDocument();
    expect(within(main).getByText(/출근/)).toBeInTheDocument();

    await user.click(within(main).getByRole('button', { name: '이걸로 입을래요' }));
    expect(await screen.findByText(/기록했어요/)).toBeInTheDocument();
    const saved = await loadItems();
    expect(saved.find((i) => i.name === '흰 셔츠')!.wearCount).toBe(1);
  });

  it('옷장이 비어 있으면 샘플 옷을 넣어 바로 체험할 수 있다', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: '옷장' }));
    await user.click(screen.getByRole('button', { name: /샘플 옷/ }));
    expect((await loadItems()).length).toBeGreaterThanOrEqual(10);
    await user.click(screen.getByRole('button', { name: '오늘' }));
    await screen.findByText(/서울/);
    await user.click(screen.getByRole('button', { name: '코디 추천받기' }));
    expect(await screen.findByRole('article', { name: '추천 1' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: '대안 1' })).toBeInTheDocument();
  });

  it('옷이 없을 때 추천을 누르면 무엇이 부족한지 알려준다', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(/서울/);
    await user.click(screen.getByRole('button', { name: '코디 추천받기' }));
    expect(await screen.findByText(/상의.*하의|하의.*상의/)).toBeInTheDocument();
  });
});

describe('설정: 마네킹 모습', () => {
  it('성별·머리를 바꾸면 미리보기와 추천 화면에 반영되고 저장된다', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: '설정' }));
    await user.selectOptions(screen.getByLabelText('성별'), 'female');
    await user.selectOptions(screen.getByLabelText('머리'), 'long');
    const preview = screen.getByRole('img', { name: /입은 모습/ });
    expect(preview.dataset.body).toBe('female');
    expect(preview.dataset.hair).toBe('long');

    await user.click(screen.getByRole('button', { name: '옷장' }));
    await user.click(screen.getByRole('button', { name: /샘플 옷/ }));
    await user.click(screen.getByRole('button', { name: '오늘' }));
    await screen.findByText(/서울/);
    await user.click(screen.getByRole('button', { name: '코디 추천받기' }));
    const main = await screen.findByRole('article', { name: '추천 1' });
    expect(within(main).getByRole('img').dataset.body).toBe('female');
  });
});
