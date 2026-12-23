/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 'true'면 외부 날씨 API 대신 고정 Mock 날씨 사용 (테스트·E2E) */
  readonly VITE_MOCK_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
