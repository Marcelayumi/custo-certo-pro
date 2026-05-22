/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_SUPABASE_PROJECT_ID: string;
  /** Base da API Spring Boot, ex.: http://localhost:8080/api/v1 */
  readonly VITE_API_BASE_URL?: string;
  /** true = módulo Produtos usa backend Java (useProducts) */
  readonly VITE_USE_API_PRODUCTS?: string;
  /** true = insumos/ingredientes via backend Java (useInsumos) */
  readonly VITE_USE_API_INSUMOS?: string;
  /** true = leitura de fichas via backend Java (useTechnicalSheets / catálogo) */
  readonly VITE_USE_API_FICHAS?: string;
  /** true = gravação de ficha via PUT Java (useFichaTecnicaSave); false = Supabase */
  readonly VITE_USE_API_FICHA_WRITE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
