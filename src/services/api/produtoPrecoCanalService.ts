import type {
  ProdutoPrecoCanalItemApi,
  ProdutoPrecoCanalSalvarApi,
  ProdutoPrecosCanalApi,
} from '@/types/canalVenda';
import { arredondarValorMonetario } from '@/lib/precificacao/calcularPrecoPorMargem';
import { apiGet, apiPut } from './apiClient';

const BASE = 'produtos';

/** GET /api/v1/produtos/{id}/precos-canal */
export function fetchProdutoPrecosCanal(
  produtoId: string,
  precoBase?: number,
  signal?: AbortSignal,
): Promise<ProdutoPrecosCanalApi> {
  const precoBaseNormalizado =
    precoBase != null && precoBase > 0 ? arredondarValorMonetario(precoBase) : undefined;
  const params =
    precoBaseNormalizado != null && precoBaseNormalizado > 0
      ? `?precoBase=${precoBaseNormalizado}`
      : '';
  return apiGet<ProdutoPrecosCanalApi>(`${BASE}/${produtoId}/precos-canal${params}`, { signal });
}

/** PUT /api/v1/produtos/{id}/precos-canal/{canalVendaId} */
export function salvarProdutoPrecoCanal(
  produtoId: string,
  canalVendaId: string,
  body: ProdutoPrecoCanalSalvarApi,
): Promise<ProdutoPrecoCanalItemApi> {
  return apiPut<ProdutoPrecoCanalItemApi>(
    `${BASE}/${produtoId}/precos-canal/${canalVendaId}`,
    {
      ...body,
      precoBase: arredondarValorMonetario(body.precoBase),
      precoPersonalizado:
        body.precoPersonalizado != null && body.precoPersonalizado > 0
          ? arredondarValorMonetario(body.precoPersonalizado)
          : body.precoPersonalizado,
    },
  );
}
