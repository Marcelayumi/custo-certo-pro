/**
 * Autenticação própria via API Java (sem Supabase Auth).
 */
import { buildApiUrl, getApiBaseUrl } from '@/lib/api/config';
import { parseApiErrorBody } from '@/lib/api/apiError';
import { ApiHttpError } from '@/services/api/apiClient';
import { getAccessToken } from '@/lib/auth/tokenStorage';

export interface AuthUser {
  id: string;
  email: string;
  nome: string;
  negocioId: string;
  /** Data URL da foto de perfil; null/undefined = sem foto. */
  fotoUrl?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: AuthUser;
}

export interface RegisterInput {
  email: string;
  senha: string;
  nome: string;
}

export interface LoginInput {
  email: string;
  senha: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  senha: string;
}

export interface MessageResponse {
  message: string;
}

async function authRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  const url = buildApiUrl(getApiBaseUrl(), path).toString();

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const token = getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();

  if (!res.ok) {
    throw new ApiHttpError(
      `HTTP ${res.status}: ${res.statusText}`,
      res.status,
      { body: text || undefined, url }
    );
  }

  if (res.status === 204 || !text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  return authRequest<AuthResponse>('POST', 'auth/register', {
    email: input.email.trim().toLowerCase(),
    senha: input.senha,
    nome: input.nome.trim(),
  });
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  return authRequest<AuthResponse>('POST', 'auth/login', {
    email: input.email.trim().toLowerCase(),
    senha: input.senha,
  });
}

export async function fetchMe(): Promise<AuthUser> {
  return authRequest<AuthUser>('GET', 'auth/me');
}

export async function updateFotoPerfil(dataUrl: string): Promise<AuthUser> {
  return authRequest<AuthUser>('PUT', 'auth/me/foto', { dataUrl });
}

export async function deleteFotoPerfil(): Promise<AuthUser> {
  return authRequest<AuthUser>('DELETE', 'auth/me/foto');
}

export async function requestPasswordReset(email: string): Promise<string> {
  const response = await authRequest<MessageResponse>('POST', 'auth/forgot-password', { email });
  return response?.message ?? 'Se o e-mail existir, enviaremos um link para redefinir sua senha.';
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  await authRequest<MessageResponse>('POST', 'auth/reset-password', {
    token: input.token,
    senha: input.senha,
  });
}

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof ApiHttpError) {
    const parsed = parseApiErrorBody(error.body);
    if (parsed?.message) {
      return parsed.message;
    }
    if (error.status === 401) {
      return 'E-mail ou senha inválidos.';
    }
    if (error.status === 500) {
      return 'Não foi possível conectar ao servidor. Verifique se a API está rodando na porta 8080 e tente novamente.';
    }
    if (error.status === 409) {
      return 'Este e-mail já está cadastrado.';
    }
    if (error.status === 400) {
      return parsed?.message ?? 'Link inválido ou expirado. Solicite um novo.';
    }
  }
  if (error instanceof Error) {
    const msg = error.message.trim();
    if (
      msg === 'Failed to fetch' ||
      msg === 'NetworkError when attempting to fetch resource.' ||
      msg.toLowerCase().includes('networkerror')
    ) {
      return 'Não foi possível conectar ao servidor. Abra o app em http://localhost:8081 e confira se a API está rodando (porta 8080).';
    }
    return msg;
  }
  return 'Não foi possível completar a operação.';
}
