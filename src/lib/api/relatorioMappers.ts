import { startOfMonth } from 'date-fns';
import type { DemonstrativoMensalApi, RelatorioMensalItem } from '@/types/relatorio';

function num(v: number | string | null | undefined): number {
  if (v === null || v === undefined) return 0;
  return typeof v === 'number' ? v : Number(v);
}

export function demonstrativoTemDados(api: DemonstrativoMensalApi): boolean {
  return (
    api.diasComFaturamento > 0 ||
    api.quantidadeLancamentosDespesas > 0 ||
    num(api.faturamentoTotal) > 0 ||
    num(api.totalDespesasVariaveis) > 0
  );
}

export function demonstrativoApiParaRelatorioMensal(api: DemonstrativoMensalApi): RelatorioMensalItem {
  const fat = api.totaisFaturamentoFormaPagamento;
  const [ano, mesNum] = api.mes.split('-').map(Number);

  return {
    mes: startOfMonth(new Date(ano, mesNum - 1, 1)),
    mesKey: api.mes,
    faturamento: num(api.faturamentoTotal),
    custosFixos: num(api.totalCustosFixosEfetivos),
    custosVariaveis: num(api.totalDespesasVariaveis),
    resultado: num(api.resultadoOperacional),
    margem: num(api.margemOperacionalPercentual),
    diasLancados: api.diasComFaturamento,
    totalCredito: num(fat?.totalCredito),
    totalDebito: num(fat?.totalDebito),
    totalPix: num(fat?.totalPix),
    totalDinheiro: num(fat?.totalDinheiro),
    porPagamento: {
      credito: num(api.despesasCredito),
      debito: num(api.despesasDebito),
      pix: num(api.despesasPix),
      dinheiro: num(api.despesasDinheiro),
    },
  };
}

/** Normaliza mes yyyy-MM a partir de string de data. */
export function mesKeyFromDateStr(dateStr: string): string {
  const s = dateStr.split('T')[0] || dateStr;
  const [y, m] = s.split('-').map(Number);
  if (!y || !m) return '';
  return `${y}-${String(m).padStart(2, '0')}`;
}
