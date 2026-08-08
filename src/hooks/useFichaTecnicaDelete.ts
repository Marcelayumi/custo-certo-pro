import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { logApiError } from '@/lib/api/config';
import { useTenantId } from '@/lib/auth/tenantScope';
import { invalidateFichaCatalogQueries } from '@/lib/fichas/invalidateCatalog';
import { deleteFichaTecnicaApi } from '@/services/api/fichaTecnicaService';

export function useFichaTecnicaDelete() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();

  const mutation = useMutation({
    mutationFn: async (produtoId: string) => {
      await deleteFichaTecnicaApi(produtoId);
      return produtoId;
    },
    onSuccess: (produtoId) => {
      if (tenantId) {
        invalidateFichaCatalogQueries(queryClient, tenantId, produtoId);
      }
      toast.success('Ficha técnica excluída com sucesso');
    },
    onError: (err) => {
      logApiError('ficha-delete', err);
      toast.error(getApiErrorMessage(err) || 'Não foi possível excluir. Tente novamente.');
    },
  });

  return {
    removerFichaAsync: mutation.mutateAsync,
    removendoFicha: mutation.isPending,
  };
}
