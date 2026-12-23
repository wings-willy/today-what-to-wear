# 👗 오늘 뭐 입지 (웹)

> 내 옷장과 오늘 날씨로 코디를 골라 주는 웹앱. **API 키·서버·가입 없이** 브라우저에서 돌아갑니다.

**▶ 데모: https://wings-willy.github.io/today-what-to-wear/** (설치 없이 바로 사용, 옷장에서 "샘플 옷 넣어 보기"로 체험)

| 오늘 추천 | 내 옷장 |
|---|---|
| <img src="docs/today.png" width="280" alt="오늘 날씨와 코디 추천 화면"> | <img src="docs/wardrobe.png" width="280" alt="옷장 화면"> |

## 무엇을 하나요

1. **옷 등록** — 이름·종류·색·두께(1~5)·격식(1~5)·방수 여부. 사진은 선택이고, 사진을 넣으면 가운데 영역 픽셀로 대표 색을 골라 줍니다.
2. **오늘 날씨** — [Open-Meteo](https://open-meteo.com) 공개 API(키 없음). 현재 위치 또는 도시 검색.
3. **코디 추천** — 일정(출근·운동·데이트 등)과 외출 시간을 고르면 메인 1벌 + 대안 2벌, 추천 이유, 오늘의 팁.
4. **착용 기록** — "이걸로 입을래요"를 누르면 착용 횟수·날짜를 남기고, 다음 추천에서 어제 입은 옷을 뒤로 미룹니다.
5. **백업** — 데이터는 브라우저(IndexedDB)에만 있으므로 설정에서 JSON으로 내보내기/불러오기.

## 추천 방식 (AI API 없음)

규칙으로 모든 조합에 점수를 매깁니다.

- **기온**: 체감온도·외출 시간대(오전은 최저기온 쪽, 오후는 최고기온 쪽)·추위 민감도(±3°C)로 "옷을 맞출 기온"을 정하고, 한국에서 흔히 쓰는 8단계 기온별 옷차림 표로 상의·하의·아우터 두께 범위를 정함
- **격식**: 일정별 목표 격식(출근 4, 데이트·모임 3, 운동·집 1)과의 차이
- **색**: 기본색(검정·흰색·회색·네이비·베이지·브라운·데님·카키)은 어디에나 어울리는 것으로 보고, 기본색 + 포인트 한 색 > 기본색만 > 유사색 두 개 > 원색 세 개 순
- **비·눈**: 강수확률 50% 이상이면 방수 아우터·신발 가산
- **반복 회피**: 어제·오늘 입은 옷 감점, 덜 입은 옷 소폭 가산

한계도 있습니다. 옷의 두께·격식은 직접 골라야 하고, 소재·핏·체형은 고려하지 않으며, "예쁜가"는 판단하지 못합니다. 원래 기획(Claude Vision 자동 태깅, 착장 사진 피드백, AI 이미지 생성)은 유료 API가 필요해 이 버전에서는 뺐습니다.

## 실행

```bash
npm install
npm run dev        # http://localhost:5173
```

| 명령 | 내용 |
|---|---|
| `npm test` | 단위·화면 테스트 (Vitest, Jest 호환 API) |
| `npm run test:e2e` | E2E (Playwright, Mock 날씨로 실행 — 외부 호출 없음) |
| `npm run build` | 타입 검사(strict) + 정적 빌드 → `dist/` |

`VITE_MOCK_MODE=true`이면 날씨 API 대신 고정 Mock 날씨를 씁니다 (`.env.e2e`). 비밀값은 필요 없습니다.

## 배포 (무료 정적 호스팅)

빌드 결과가 정적 파일이라 어디든 올릴 수 있습니다 (`base: './'`).

- **GitHub Pages**: 저장소 Settings → Pages → Source를 "GitHub Actions"로 바꾸고 `main`에 push → `.github/workflows/deploy-pages.yml`이 테스트·빌드·배포
- **Vercel**: 저장소 import → Framework "Vite", Build `npm run build`, Output `dist` (환경변수 불필요)

## 개인정보

옷 사진과 옷장 데이터는 브라우저 밖으로 나가지 않습니다. 밖으로 나가는 요청은 Open-Meteo 날씨·도시 검색뿐이며, 좌표(소수점 그대로)와 도시 이름만 보냅니다. 날씨는 30분 동안 캐시합니다.

## 기술

React 19 · TypeScript (strict) · Vite · idb-keyval(IndexedDB) · Vitest · Testing Library · Playwright

## 라이선스

MIT
