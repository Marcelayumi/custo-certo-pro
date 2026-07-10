import { useMemo } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { formatarNomeExibicao } from '@/lib/formatters';

function obterIniciaisUsuario(nome: string | null | undefined): string {
  const limpo = (nome ?? '').trim();
  if (!limpo) return '?';
  const partes = limpo.split(/\s+/).filter(Boolean);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0] ?? ''}${partes[partes.length - 1][0] ?? ''}`.toUpperCase();
}

export function useNomeUsuarioExibicao() {
  const { user } = useAuth();

  return useMemo(() => {
    const nomeBruto = user?.nome ?? '';
    const nomeExibicao = formatarNomeExibicao(nomeBruto);
    return {
      nomeExibicao: nomeExibicao || null,
      iniciais: obterIniciaisUsuario(nomeBruto),
    };
  }, [user?.nome]);
}
