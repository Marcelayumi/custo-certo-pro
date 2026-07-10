export interface TotaisPorFormaPagamentoApi {
  totalCredito: number;
  totalDebito: number;
  totalPix: number;
  totalDinheiro: number;
}

export interface DemonstrativoMensalApi {
  mes: string;
  faturamentoTotal: number;
  diasComFaturamento: number;
  ticketMedio: number;
  totalDespesasVariaveis: number;
  totalCustosFixosEfetivos: number;
  resultadoOperacional: number;
  margemOperacionalPercentual: number;
  pesoCustosFixosPercentual: number;
  pesoDespesasVariaveisPercentual: number;
  totaisFaturamentoFormaPagamento: TotaisPorFormaPagamentoApi;
  despesasCredito: number;
  despesasDebito: number;
  despesasPix: number;
  despesasDinheiro: number;
  quantidadeLancamentosDespesas: number;
  quantidadeLancamentosFaturamento: number;
  avisos: string[];
}

export interface RelatorioMensalItem {
  mes: Date;
  mesKey: string;
  faturamento: number;
  custosFixos: number;
  custosVariaveis: number;
  resultado: number;
  margem: number;
  diasLancados: number;
  totalCredito: number;
  totalDebito: number;
  totalPix: number;
  totalDinheiro: number;
  porPagamento: { credito: number; debito: number; pix: number; dinheiro: number };
}
