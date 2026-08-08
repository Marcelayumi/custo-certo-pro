/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base da API Spring Boot, ex.: http://localhost:8080/api/v1 */
  readonly VITE_API_BASE_URL?: string;
  /** Temporário: exclusão em massa nos catálogos (testes da Central de Importação). */
  readonly VITE_ENABLE_BULK_DELETE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
