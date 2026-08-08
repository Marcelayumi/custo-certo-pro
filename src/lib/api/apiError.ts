import { ApiHttpError } from '@/services/api/apiClient';

export interface ApiErrorBody {
  timestamp?: string;
  status?: number;
  error?: string;
  code?: string;
  message?: string;
  path?: string;
}

const MENSAGEM_ERRO_GENERICA =
  'Não foi possível carregar esta configuração no momento. Tente novamente.';

function isMensagemTecnica(message: string): boolean {
  return (
    message.includes('is not a function') ||
    message.includes('is not defined') ||
    message.includes('Cannot read propert') ||
    message.includes('Unexpected token')
  );
}

/** Mensagem amigável para exibir na UI. */
export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiHttpError) {
    const parsed = error.apiBody;
    if (parsed?.message) {
      return parsed.code ? `${parsed.message} (${parsed.code})` : parsed.message;
    }
    if (error.isNetworkError) {
      return 'Não foi possível conectar ao servidor. Verifique se o backend está em execução (porta 8080) e se a URL da API está correta.';
    }
    if (error.isCorsError) {
      return 'Erro de CORS: o backend não autorizou a origem do frontend. Confirme a porta do Vite (8081) na configuração CORS do Spring.';
    }
    if (error.isTimeout) {
      return 'A requisição expirou. O servidor demorou demais para responder.';
    }
    if (error.status === 401) {
      if (error.message.includes('Sessão')) {
        return error.message;
      }
      return 'Sessão expirada ou não autorizada. Faça login novamente.';
    }
    if (isMensagemTecnica(error.message)) {
      console.error('[API] Erro técnico suprimido na UI:', error);
      return MENSAGEM_ERRO_GENERICA;
    }
    return error.message;
  }
  if (error instanceof Error) {
    if (isMensagemTecnica(error.message)) {
      console.error('[API] Erro técnico suprimido na UI:', error);
      return MENSAGEM_ERRO_GENERICA;
    }
    return error.message;
  }
  return MENSAGEM_ERRO_GENERICA;
}

/** Mensagem quando o backend bloqueia exclusão por ficha técnica vinculada (409). */
export const PRODUTO_FICHA_VINCULADA_MSG =
  'Este produto possui ficha técnica vinculada. Remova a ficha técnica antes de excluir o produto.';

export function isProdutoFichaVinculadaError(error: unknown): boolean {
  if (!(error instanceof ApiHttpError) || error.status !== 409) return false;
  return error.apiBody?.code === 'PRODUTO_VINCULO_FICHA_TECNICA';
}

export function getProdutoDeleteErrorMessage(error: unknown): string {
  if (isProdutoFichaVinculadaError(error)) return PRODUTO_FICHA_VINCULADA_MSG;
  return getApiErrorMessage(error);
}

export function parseApiErrorBody(text?: string): ApiErrorBody | undefined {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as ApiErrorBody;
  } catch {
    return undefined;
  }
}
