import type { QueryClient } from '@tanstack/react-query';
import type { InsumoListItem } from '@/lib/api/insumoMappers';
import { isEmbalagemInsumo } from '@/lib/api/insumoMappers';
import type { CustoFixoLegado } from '@/lib/api/custoMappers';
import {
  capturarSnapshotPortifolioPrecificacao,
  obterDadosCatalogoDoCache,
  registrarEventoImpactoPrecificacao,
  type SnapshotProdutoImpacto,
  type TipoEventoImpactoPrecificacao,
} from '@/lib/precificacao/eventosImpactoPrecificacao';

function custoUnitarioInsumo(insumo: Pick<InsumoListItem, 'custo_embalagem' | 'quantidade_embalagem'>): number {
  const qtd = Number(insumo.quantidade_embalagem) || 1;
  return Number(insumo.custo_embalagem) / qtd;
}

export function registrarImpactoInsumoAtualizado(
  tenantId: string,
  anterior: InsumoListItem,
  atualizado: InsumoListItem,
  snapshotsAntes: Record<string, SnapshotProdutoImpacto>,
  produtoIdsDiretos: string[],
): void {
  const custoAnterior = custoUnitarioInsumo(anterior);
  const custoNovo = custoUnitarioInsumo(atualizado);
  if (Math.abs(custoAnterior - custoNovo) < 0.0001) return;

  const tipo: TipoEventoImpactoPrecificacao = isEmbalagemInsumo(atualizado) ? 'embalagem' : 'ingrediente';

  registrarEventoImpactoPrecificacao({
    tenantId,
    tipo,
    origemRotulo: atualizado.nome,
    origemEntidadeId: atualizado.id,
    valorAnterior: custoAnterior,
    valorNovo: custoNovo,
    snapshotsAntes,
    produtoIdsDiretos,
  });
}

export function registrarImpactoCustoFixoAtualizado(
  tenantId: string,
  anterior: CustoFixoLegado,
  atualizado: Partial<CustoFixoLegado>,
  snapshotsAntes: Record<string, SnapshotProdutoImpacto>,
): void {
  const valorAnterior = Number(anterior.valor ?? 0);
  const valorNovo = Number(atualizado.valor ?? anterior.valor ?? 0);
  if (Math.abs(valorAnterior - valorNovo) < 0.0001) return;

  registrarEventoImpactoPrecificacao({
    tenantId,
    tipo: 'custo-fixo',
    origemRotulo: `"${atualizado.nome ?? anterior.nome}"`,
    valorAnterior,
    valorNovo,
    snapshotsAntes,
  });
}

export function registrarImpactoProLabore(
  tenantId: string,
  valorAnterior: number,
  valorNovo: number,
  snapshotsAntes: Record<string, SnapshotProdutoImpacto>,
  forcar = false,
): void {
  if (!forcar && Math.abs(valorAnterior - valorNovo) < 0.0001) return;

  registrarEventoImpactoPrecificacao({
    tenantId,
    tipo: 'pro-labore',
    origemRotulo: 'Mão de obra',
    valorAnterior,
    valorNovo,
    snapshotsAntes,
  });
}

export function registrarImpactoFichaTecnica(
  tenantId: string,
  produtoId: string,
  produtoNome: string,
  tipo: 'rendimento-ficha' | 'tempo-producao',
  snapshotsAntes: Record<string, SnapshotProdutoImpacto>,
  produtoIdsDiretos: string[],
  valorAnterior?: number | string | null,
  valorNovo?: number | string | null,
): void {
  registrarEventoImpactoPrecificacao({
    tenantId,
    tipo,
    origemRotulo: `"${produtoNome}"`,
    valorAnterior,
    valorNovo,
    snapshotsAntes,
    produtoIdsDiretos,
  });
}

export function capturarSnapshotAntesMutacao(
  queryClient: QueryClient,
  tenantId: string,
): Record<string, SnapshotProdutoImpacto> {
  const { produtos, fichas } = obterDadosCatalogoDoCache(queryClient, tenantId);
  return capturarSnapshotPortifolioPrecificacao(produtos, fichas);
}
