/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base da API Spring Boot, ex.: http://localhost:8080/api/v1 */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
