import { endOfMonth, format, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatarMoeda } from '@/lib/formatters';
import type { ClassificacaoPesoCustosFixos } from './relatorioMensalCalculos';

export type SemanticoResumoGerencial = 'positive' | 'neutral' | 'attention' | 'critical';

export type StatusPeriodoRelatorio = 'futuro' | 'em_andamento' | 'ultimo_dia' | 'encerrado';

export type ResumoGerencialMensal = {
  titulo: string;
  texto: string;
  semantico: SemanticoResumoGerencial;
  statusPeriodo: StatusPeriodoRelatorio;
};

type GerarResumoParams = {
  mesReferencia: Date;
  faturamento: number;
  resultado: number;
  margem: number;
  metaFaturamentoMensal: number;
  percentualMeta: number;
  pesoCustosFixos: number;
  classificacaoPeso: ClassificacaoPesoCustosFixos;
  diasLancados: number;
  agora?: Date;
};

function nomeMes(mesReferencia: Date): string {
  return format(mesReferencia, 'MMMM', { locale: ptBR });
}

function chaveMes(data: Date): string {
  return format(data, 'yyyy-MM');
}

/**
 * Classifica o mês selecionado em relação a "agora".
 * O último dia do mês corrente ainda é considerado em andamento (com nuance própria).
 */
export function classificarPeriodoRelatorio(
  mesReferencia: Date,
  agora: Date = new Date(),
): StatusPeriodoRelatorio {
  const ref = chaveMes(mesReferencia);
  const atual = chaveMes(agora);

  if (ref > atual) return 'futuro';
  if (ref < atual) return 'encerrado';
  if (isSameDay(agora, endOfMonth(mesReferencia))) return 'ultimo_dia';
  return 'em_andamento';
}

function tituloResumo(status: StatusPeriodoRelatorio): string {
  if (status === 'encerrado') return 'Resumo do mês';
  if (status === 'futuro') return 'Resumo do mês';
  if (status === 'ultimo_dia') return 'Situação atual';
  return 'Resumo parcial';
}

function fraseCustosFixos(
  classificacao: ClassificacaoPesoCustosFixos,
  mesEncerrado: boolean,
): string {
  if (classificacao === 'excelente' || classificacao === 'bom') {
    return mesEncerrado
      ? 'manteve os custos fixos dentro do esperado'
      : 'está mantendo os custos fixos dentro do esperado';
  }
  if (classificacao === 'atencao') {
    return mesEncerrado
      ? 'precisou ficar de olho nos custos fixos'
      : 'precisa ficar de olho nos custos fixos';
  }
  return mesEncerrado
    ? 'enfrentou custos fixos elevados no período'
    : 'está enfrentando custos fixos elevados neste mês';
}

function prefixoUltimoDia(status: StatusPeriodoRelatorio): string {
  return status === 'ultimo_dia' ? 'Hoje é o último dia do mês. ' : '';
}

export function gerarResumoGerencialMensal(params: GerarResumoParams): ResumoGerencialMensal {
  const agora = params.agora ?? new Date();
  const statusPeriodo = classificarPeriodoRelatorio(params.mesReferencia, agora);
  const mes = nomeMes(params.mesReferencia);
  const titulo = tituloResumo(statusPeriodo);
  const mesEncerrado = statusPeriodo === 'encerrado';
  const {
    faturamento,
    resultado,
    margem,
    metaFaturamentoMensal,
    percentualMeta,
    classificacaoPeso,
    diasLancados,
  } = params;

  if (statusPeriodo === 'futuro') {
    return {
      titulo,
      texto: `${mes} ainda não começou. Quando houver lançamentos, o CustoCerto mostrará a evolução do período.`,
      semantico: 'neutral',
      statusPeriodo,
    };
  }

  if (diasLancados === 0 && faturamento === 0) {
    return {
      titulo,
      texto: mesEncerrado
        ? `Não existem lançamentos para ${mes}. Registre faturamento e despesas para gerar o fechamento do mês.`
        : `Ainda não há lançamentos em ${mes}. Registre o faturamento para acompanhar a evolução do mês.`,
      semantico: 'neutral',
      statusPeriodo,
    };
  }

  const prefixo = prefixoUltimoDia(statusPeriodo);

  if (resultado < 0) {
    return {
      titulo,
      texto: mesEncerrado
        ? `${mes} fechou em prejuízo de ${formatarMoeda(Math.abs(resultado))}. As despesas superaram o faturamento — vale revisar custos e buscar recuperar o ritmo de vendas.`
        : `${prefixo}Até o momento o negócio acumula prejuízo de ${formatarMoeda(Math.abs(resultado))}. Vale revisar custos e reforçar as vendas enquanto o mês ainda está em aberto.`,
      semantico: 'critical',
      statusPeriodo,
    };
  }

  const temMeta = metaFaturamentoMensal > 0;
  const metaAtingida = temMeta && faturamento >= metaFaturamentoMensal;
  const lucroAlto = resultado > 0 && margem >= 15;
  const lucroBaixo = resultado > 0 && margem < 10;
  const custosElevados = classificacaoPeso === 'atencao' || classificacaoPeso === 'critico';

  if (metaAtingida && lucroAlto) {
    return {
      titulo,
      texto: mesEncerrado
        ? `Excelente ${mes}! Você atingiu a meta, obteve ${formatarMoeda(resultado)} de lucro e ${fraseCustosFixos(classificacaoPeso, true)}.`
        : `${prefixo}Excelente momento: você já atingiu a meta, faturou ${formatarMoeda(faturamento)} e acumula ${formatarMoeda(resultado)} de lucro. ${fraseCustosFixos(classificacaoPeso, false)}.`,
      semantico: 'positive',
      statusPeriodo,
    };
  }

  if (metaAtingida) {
    return {
      titulo,
      texto: mesEncerrado
        ? `${mes} foi um mês positivo. Você atingiu a meta de faturamento e fechou com ${formatarMoeda(resultado)} de lucro.`
        : `${prefixo}Até hoje você faturou ${formatarMoeda(faturamento)}, já atingiu a meta e possui um lucro acumulado de ${formatarMoeda(resultado)}.`,
      semantico: 'positive',
      statusPeriodo,
    };
  }

  if (temMeta && percentualMeta >= 85 && lucroAlto) {
    return {
      titulo,
      texto: mesEncerrado
        ? `${mes} foi um bom mês. Você atingiu ${percentualMeta.toFixed(0)}% da meta, obteve ${formatarMoeda(resultado)} de lucro e ${fraseCustosFixos(classificacaoPeso, true)}.`
        : `${prefixo}Até o momento você atingiu ${percentualMeta.toFixed(0)}% da meta, faturou ${formatarMoeda(faturamento)} e acumula ${formatarMoeda(resultado)} de lucro. ${fraseCustosFixos(classificacaoPeso, false)}.`,
      semantico: 'positive',
      statusPeriodo,
    };
  }

  if (temMeta && percentualMeta < 85 && lucroBaixo) {
    return {
      titulo,
      texto: mesEncerrado
        ? `${mes} ficou abaixo da meta (${percentualMeta.toFixed(0)}% atingido) com lucro apertado de ${formatarMoeda(resultado)}. Vale reforçar as vendas no próximo período.`
        : `${prefixo}Até hoje você faturou ${formatarMoeda(faturamento)} (${percentualMeta.toFixed(0)}% da meta) com lucro acumulado de ${formatarMoeda(resultado)}. Ainda dá tempo de reforçar as vendas.`,
      semantico: 'attention',
      statusPeriodo,
    };
  }

  if (custosElevados && resultado > 0) {
    return {
      titulo,
      texto: mesEncerrado
        ? `${mes} fechou com ${formatarMoeda(resultado)} de lucro, mas os custos fixos pesaram no faturamento. Acompanhe de perto para proteger a margem.`
        : `${prefixo}Até o momento seu negócio acumula ${formatarMoeda(resultado)} de lucro, mas os custos fixos estão pesando no faturamento. Acompanhe de perto para proteger a margem.`,
      semantico: 'attention',
      statusPeriodo,
    };
  }

  if (lucroAlto) {
    return {
      titulo,
      texto: mesEncerrado
        ? `${mes} foi um bom mês, com ${formatarMoeda(resultado)} de lucro e margem de ${margem.toFixed(1)}%.`
        : `${prefixo}Até o momento seu negócio acumula ${formatarMoeda(resultado)} de lucro neste mês, com margem de ${margem.toFixed(1)}%.`,
      semantico: 'positive',
      statusPeriodo,
    };
  }

  if (lucroBaixo) {
    return {
      titulo,
      texto: mesEncerrado
        ? `${mes} fechou no azul com ${formatarMoeda(resultado)} de lucro, mas a margem ficou apertada. Continue acompanhando custos e vendas.`
        : `${prefixo}Até hoje você faturou ${formatarMoeda(faturamento)} e possui um lucro acumulado de ${formatarMoeda(resultado)}, ainda com margem apertada. Continue acompanhando custos e vendas.`,
      semantico: 'attention',
      statusPeriodo,
    };
  }

  if (resultado === 0) {
    return {
      titulo,
      texto: mesEncerrado
        ? `${mes} fechou empatado, sem lucro nem prejuízo.`
        : `${prefixo}Até o momento o resultado do mês está empatado. Continue registrando os lançamentos para acompanhar a evolução.`,
      semantico: 'neutral',
      statusPeriodo,
    };
  }

  return {
    titulo,
    texto: mesEncerrado
      ? `${mes} fechou com ${formatarMoeda(resultado)} de lucro. Continue registrando os lançamentos para acompanhar a evolução do negócio.`
      : `${prefixo}Até o momento seu negócio acumula ${formatarMoeda(resultado)} de lucro neste mês.`,
    semantico: 'neutral',
    statusPeriodo,
  };
}
