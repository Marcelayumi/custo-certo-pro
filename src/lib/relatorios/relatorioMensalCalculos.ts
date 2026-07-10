import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export type FormaPagamentoChave = 'credito' | 'debito' | 'pix' | 'dinheiro';

export type TotaisPorPagamento = Record<FormaPagamentoChave, number>;

export type RelatorioMensalCalculado = {
  faturamento: number;
  custosFixos: number;
  custosVariaveis: number;
  resultado: number;
  margem: number;
  ticketMedio: number;
  diasLancados: number;
  totalCredito: number;
  totalDebito: number;
  totalPix: number;
  totalDinheiro: number;
};

export type DiaDestaque = {
  data: string;
  dataCurta: string;
  valor: number;
};

export type ClassificacaoPesoCustosFixos = 'excelente' | 'bom' | 'atencao' | 'critico';

export type ResultadoClassificacaoPeso = {
  classificacao: ClassificacaoPesoCustosFixos;
  rotulo: string;
  mensagem: string;
};

type FaturamentoDia = {
  data: string;
  total: number | string;
  credito?: number | null;
  debito?: number | null;
  pix?: number | null;
  dinheiro?: number | null;
};

export function temMovimentacaoNoMes(params: {
  diasLancados: number;
  totalMes: number;
  totalCustosVariaveisMes: number;
}): boolean {
  return params.diasLancados > 0 || params.totalMes > 0 || params.totalCustosVariaveisMes > 0;
}

function relatorioMensalZerado(): RelatorioMensalCalculado {
  return {
    faturamento: 0,
    custosFixos: 0,
    custosVariaveis: 0,
    resultado: 0,
    margem: 0,
    ticketMedio: 0,
    diasLancados: 0,
    totalCredito: 0,
    totalDebito: 0,
    totalPix: 0,
    totalDinheiro: 0,
  };
}

export function calcularPercentualParte(parte: number, total: number): number {
  if (total <= 0) return 0;
  return (parte / total) * 100;
}

export function montarRelatorioMensal(params: {
  faturamentos: FaturamentoDia[];
  totalMes: number;
  diasLancados: number;
  totalCustosFixos: number;
  totalCustosVariaveisMes: number;
  totaisPorPagamento?: TotaisPorPagamento;
}): RelatorioMensalCalculado {
  if (
    !temMovimentacaoNoMes({
      diasLancados: params.diasLancados,
      totalMes: params.totalMes,
      totalCustosVariaveisMes: params.totalCustosVariaveisMes,
    })
  ) {
    return relatorioMensalZerado();
  }

  const faturamentoTotal = params.totalMes;
  const resultado = faturamentoTotal - params.totalCustosFixos - params.totalCustosVariaveisMes;
  const margem = faturamentoTotal > 0 ? (resultado / faturamentoTotal) * 100 : 0;
  const ticketMedio = params.diasLancados > 0 ? faturamentoTotal / params.diasLancados : 0;

  const totais = params.totaisPorPagamento ?? {
    credito: params.faturamentos.reduce((acc, f) => acc + Number(f.credito || 0), 0),
    debito: params.faturamentos.reduce((acc, f) => acc + Number(f.debito || 0), 0),
    pix: params.faturamentos.reduce((acc, f) => acc + Number(f.pix || 0), 0),
    dinheiro: params.faturamentos.reduce((acc, f) => acc + Number(f.dinheiro || 0), 0),
  };

  return {
    faturamento: faturamentoTotal,
    custosFixos: params.totalCustosFixos,
    custosVariaveis: params.totalCustosVariaveisMes,
    resultado,
    margem,
    ticketMedio,
    diasLancados: params.diasLancados,
    totalCredito: totais.credito,
    totalDebito: totais.debito,
    totalPix: totais.pix,
    totalDinheiro: totais.dinheiro,
  };
}

export function calcularDiasDestaque(faturamentos: FaturamentoDia[]): {
  melhor: DiaDestaque | null;
  pior: DiaDestaque | null;
} {
  if (faturamentos.length === 0) return { melhor: null, pior: null };

  const porDia = new Map<string, number>();
  for (const item of faturamentos) {
    if (!item.data) continue;
    const valor = Math.max(0, Number(item.total) || 0);
    porDia.set(item.data, (porDia.get(item.data) ?? 0) + valor);
  }

  if (porDia.size === 0) return { melhor: null, pior: null };

  const entradas = [...porDia.entries()];
  const melhorEntrada = entradas.reduce((acc, cur) => (cur[1] > acc[1] ? cur : acc));
  const piorEntrada = entradas.reduce((acc, cur) => (cur[1] < acc[1] ? cur : acc));

  const paraDestaque = ([data, valor]: [string, number]): DiaDestaque => ({
    data,
    dataCurta: format(new Date(`${data}T12:00:00`), 'dd/MM', { locale: ptBR }),
    valor,
  });

  return {
    melhor: paraDestaque(melhorEntrada),
    pior: paraDestaque(piorEntrada),
  };
}

export function calcularDiferencaMeta(
  faturamento: number,
  meta: number,
): { atingido: number; faltou: number; superou: number } {
  const atingido = meta > 0 ? (faturamento / meta) * 100 : 0;
  const faltou = faturamento < meta ? meta - faturamento : 0;
  const superou = faturamento > meta ? faturamento - meta : 0;
  return { atingido, faltou, superou };
}

export function classificarPesoCustosFixos(percentual: number): ResultadoClassificacaoPeso {
  if (percentual <= 30) {
    return {
      classificacao: 'excelente',
      rotulo: 'Excelente',
      mensagem: 'Os custos fixos estão em um patamar excelente em relação ao faturamento.',
    };
  }
  if (percentual <= 40) {
    return {
      classificacao: 'bom',
      rotulo: 'Bom',
      mensagem: 'Os custos fixos estão em um nível saudável. Continue acompanhando.',
    };
  }
  if (percentual <= 55) {
    return {
      classificacao: 'atencao',
      rotulo: 'Atenção',
      mensagem: 'Os custos fixos começam a pesar no faturamento. Vale ficar de olho.',
    };
  }
  return {
    classificacao: 'critico',
    rotulo: 'Crítico',
    mensagem: 'Os custos fixos estão muito altos em relação ao faturamento. Priorize revisão de despesas.',
  };
}
