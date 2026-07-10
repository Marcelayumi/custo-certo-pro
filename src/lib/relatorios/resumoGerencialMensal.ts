import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatarMoeda } from '@/lib/formatters';
import type { ClassificacaoPesoCustosFixos } from './relatorioMensalCalculos';

export type SemanticoResumoGerencial = 'positive' | 'neutral' | 'attention' | 'critical';

export type ResumoGerencialMensal = {
  texto: string;
  semantico: SemanticoResumoGerencial;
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
};

function nomeMes(mesReferencia: Date): string {
  return format(mesReferencia, 'MMMM', { locale: ptBR });
}

function fraseCustosFixos(classificacao: ClassificacaoPesoCustosFixos): string {
  if (classificacao === 'excelente' || classificacao === 'bom') {
    return 'manteve os custos fixos dentro do esperado';
  }
  if (classificacao === 'atencao') {
    return 'precisa ficar de olho nos custos fixos';
  }
  return 'enfrentou custos fixos elevados no período';
}

export function gerarResumoGerencialMensal(params: GerarResumoParams): ResumoGerencialMensal {
  const mes = nomeMes(params.mesReferencia);
  const { faturamento, resultado, margem, metaFaturamentoMensal, percentualMeta, classificacaoPeso, diasLancados } =
    params;

  if (diasLancados === 0 && faturamento === 0) {
    return {
      texto: `Não existem lançamentos para ${mes}. Registre faturamento e despesas para gerar o fechamento do mês.`,
      semantico: 'neutral',
    };
  }

  if (resultado < 0) {
    return {
      texto: `${mes} fechou em prejuízo de ${formatarMoeda(Math.abs(resultado))}. As despesas superaram o faturamento — vale revisar custos e buscar recuperar o ritmo de vendas.`,
      semantico: 'critical',
    };
  }

  const temMeta = metaFaturamentoMensal > 0;
  const metaAtingida = temMeta && faturamento >= metaFaturamentoMensal;
  const lucroAlto = resultado > 0 && margem >= 15;
  const lucroBaixo = resultado > 0 && margem < 10;
  const custosElevados = classificacaoPeso === 'atencao' || classificacaoPeso === 'critico';

  if (metaAtingida && lucroAlto) {
    return {
      texto: `Excelente ${mes}! Você atingiu a meta, obteve ${formatarMoeda(resultado)} de lucro e ${fraseCustosFixos(classificacaoPeso)}.`,
      semantico: 'positive',
    };
  }

  if (metaAtingida) {
    return {
      texto: `${mes} foi um mês positivo. Você atingiu a meta de faturamento e fechou com ${formatarMoeda(resultado)} de lucro.`,
      semantico: 'positive',
    };
  }

  if (temMeta && percentualMeta >= 85 && lucroAlto) {
    return {
      texto: `${mes} foi um bom mês. Você atingiu ${percentualMeta.toFixed(0)}% da meta, obteve ${formatarMoeda(resultado)} de lucro e ${fraseCustosFixos(classificacaoPeso)}.`,
      semantico: 'positive',
    };
  }

  if (temMeta && percentualMeta < 85 && lucroBaixo) {
    return {
      texto: `${mes} ficou abaixo da meta (${percentualMeta.toFixed(0)}% atingido) com lucro apertado de ${formatarMoeda(resultado)}. Vale reforçar as vendas no próximo período.`,
      semantico: 'attention',
    };
  }

  if (custosElevados && resultado > 0) {
    return {
      texto: `${mes} fechou com ${formatarMoeda(resultado)} de lucro, mas os custos fixos pesaram no faturamento. Acompanhe de perto para proteger a margem.`,
      semantico: 'attention',
    };
  }

  if (lucroAlto) {
    return {
      texto: `${mes} foi um bom mês, com ${formatarMoeda(resultado)} de lucro e margem de ${margem.toFixed(1)}%.`,
      semantico: 'positive',
    };
  }

  if (lucroBaixo) {
    return {
      texto: `${mes} fechou no azul com ${formatarMoeda(resultado)} de lucro, mas a margem ficou apertada. Continue acompanhando custos e vendas.`,
      semantico: 'attention',
    };
  }

  return {
    texto: `${mes} fechou com ${formatarMoeda(resultado)} de lucro. Continue registrando os lançamentos para acompanhar a evolução do negócio.`,
    semantico: 'neutral',
  };
}
