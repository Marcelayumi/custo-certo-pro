import { endOfMonth, startOfMonth } from 'date-fns';

/**
 * Data de referência para cálculo de dias úteis conforme o mês selecionado.
 */
export function referenciaCalculoParaMes(mesReferencia: Date, agora: Date = new Date()): Date {
  const anoMes = mesReferencia.getFullYear() * 12 + mesReferencia.getMonth();
  const anoMesAgora = agora.getFullYear() * 12 + agora.getMonth();

  if (anoMes < anoMesAgora) {
    return endOfMonth(mesReferencia);
  }
  if (anoMes > anoMesAgora) {
    return startOfMonth(mesReferencia);
  }
  return agora;
}

/**
 * Projeção e média diária com base nos dias úteis já decorridos no mês
 * (dias de funcionamento configurados), não apenas nos dias com lançamento.
 */

export type ProjecaoFaturamentoResult = {
  mediaDiaria: number;
  projecaoMensal: number;
  diasUteisDecorridos: number;
  diasUteisRestantes: number;
};

export function diasUteisDecorridosNoMes(
  mesReferencia: Date,
  diasFuncionamentoMes: number,
  referencia: Date = new Date(),
): number {
  const diasFunc = Math.max(diasFuncionamentoMes, 1);
  const anoMes = mesReferencia.getFullYear() * 12 + mesReferencia.getMonth();
  const anoMesRef = referencia.getFullYear() * 12 + referencia.getMonth();
  const diasNoMes = new Date(mesReferencia.getFullYear(), mesReferencia.getMonth() + 1, 0).getDate();

  if (anoMes > anoMesRef) return 0;

  const diaCalendario =
    anoMes < anoMesRef ? diasNoMes : referencia.getDate();

  const decorridos = Math.floor((diaCalendario * diasFunc) / diasNoMes);

  if (anoMes === anoMesRef) {
    return Math.max(decorridos, 1);
  }
  return decorridos;
}

export function calcularMediaEProjecao(
  faturamentoAcumulado: number,
  mesReferencia: Date,
  diasFuncionamentoMes: number,
  referencia: Date = new Date(),
): ProjecaoFaturamentoResult {
  const diasFunc = Math.max(diasFuncionamentoMes, 1);
  const diasUteisDecorridos = diasUteisDecorridosNoMes(mesReferencia, diasFunc, referencia);
  const diasUteisRestantes = Math.max(diasFunc - diasUteisDecorridos, 0);
  const mediaDiaria = diasUteisDecorridos > 0 ? faturamentoAcumulado / diasUteisDecorridos : 0;
  const projecaoMensal = mediaDiaria * diasFunc;

  return {
    mediaDiaria,
    projecaoMensal,
    diasUteisDecorridos,
    diasUteisRestantes,
  };
}
