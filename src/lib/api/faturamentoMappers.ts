import type { FaturamentoDiario } from '@/types';
import type { FaturamentoDiarioApi, FaturamentoDiarioUpsertApi } from '@/types/faturamento';

export type FaturamentoDiarioLegado = FaturamentoDiario & {
  version?: number;
  detalhar_pagamento?: boolean;
};

export function faturamentoApiParaLegado(api: FaturamentoDiarioApi): FaturamentoDiarioLegado {
  return {
    id: api.id,
    data: api.data,
    total: Number(api.valorTotal),
    credito: api.detalharPagamento ? Number(api.valorCredito) : null,
    debito: api.detalharPagamento ? Number(api.valorDebito) : null,
    dinheiro: api.detalharPagamento ? Number(api.valorDinheiro) : null,
    pix: api.detalharPagamento ? Number(api.valorPix) : null,
    created_at: api.criadoEm,
    updated_at: api.atualizadoEm,
    version: api.version,
    detalhar_pagamento: api.detalharPagamento,
  };
}

export function buildFaturamentoUpsertApi(input: {
  total: number;
  credito?: number;
  debito?: number;
  dinheiro?: number;
  pix?: number;
  detalharPagamento?: boolean;
  version?: number;
}): FaturamentoDiarioUpsertApi {
  const detalhar =
    input.detalharPagamento ??
    (input.credito !== undefined ||
      input.debito !== undefined ||
      input.dinheiro !== undefined ||
      input.pix !== undefined);

  if (detalhar) {
    const credito = input.credito ?? 0;
    const debito = input.debito ?? 0;
    const dinheiro = input.dinheiro ?? 0;
    const pix = input.pix ?? 0;
    return {
      valorTotal: credito + debito + dinheiro + pix,
      detalharPagamento: true,
      valorCredito: credito,
      valorDebito: debito,
      valorPix: pix,
      valorDinheiro: dinheiro,
      version: input.version,
    };
  }

  return {
    valorTotal: input.total,
    detalharPagamento: false,
    version: input.version,
  };
}
