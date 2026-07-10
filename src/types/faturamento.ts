export interface FaturamentoDiarioApi {
  id: string;
  data: string;
  valorTotal: number;
  detalharPagamento: boolean;
  valorCredito: number;
  valorDebito: number;
  valorPix: number;
  valorDinheiro: number;
  version: number;
  criadoEm: string;
  atualizadoEm: string;
}

export interface FaturamentoDiarioUpsertApi {
  valorTotal: number;
  detalharPagamento?: boolean;
  valorCredito?: number;
  valorDebito?: number;
  valorPix?: number;
  valorDinheiro?: number;
  version?: number;
}

export interface FaturamentoMesApi {
  mes: string;
  totalMensal: number;
  totalCredito: number;
  totalDebito: number;
  totalPix: number;
  totalDinheiro: number;
  dias: FaturamentoDiarioApi[];
}
