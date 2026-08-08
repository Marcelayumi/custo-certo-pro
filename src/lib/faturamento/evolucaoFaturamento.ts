import { eachDayOfInterval, endOfMonth, format, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatarMoeda } from '@/lib/formatters';

export const coresEvolucaoFaturamento = {
  acima: 'hsl(var(--positive-surface-foreground))',
  neutro: 'hsl(var(--neutral-surface-foreground))',
  abaixo: 'hsl(var(--critical-surface-foreground))',
  linhaMedia: 'hsl(var(--muted-foreground) / 0.28)',
  linhaMetaDiaria: 'hsl(var(--primary))',
  vazio: 'hsl(var(--muted-foreground) / 0.15)',
} as const;

export type SemanticoEvolucao = 'positive' | 'neutral' | 'attention' | 'critical';

export type FaturamentoDiaInput = {
  data: string;
  total: number | string;
  credito?: number | null;
  debito?: number | null;
  pix?: number | null;
  dinheiro?: number | null;
};

/** Dados de um dia para painel futuro de detalhes (formas de pagamento, etc.). */
export type DetalheDiaFaturamento = {
  data: string;
  total: number;
  credito: number;
  debito: number;
  pix: number;
  dinheiro: number;
};

export type PontoEvolucaoFaturamento = {
  dia: string;
  dataIso: string;
  dataCurta: string;
  rotuloEixo: string;
  faturamento: number;
  mediaMensal: number;
  diferencaMedia: number;
  semantico: SemanticoBarra;
  corBarra: string;
  textoComparacaoMedia: string;
  temLancamento: boolean;
};

export type SemanticoBarra = 'positive' | 'neutral' | 'critical';

export type ResumoEvolucaoFaturamento = {
  maiorValor: number;
  maiorDataCurta: string;
  menorValor: number;
  menorDataCurta: string;
  mediaDiaria: number;
  diasAcimaMedia: number;
  totalDias: number;
};

export type FraseInsightEvolucao = {
  texto: string;
  semantico: SemanticoEvolucao;
};

const LIMIAR_NEUTRO_INFERIOR = 0.9;
const LIMIAR_NEUTRO_SUPERIOR = 1.1;
const LIMIAR_ESTAVEL = 0.1;

export function extrairDetalheDia(faturamento: FaturamentoDiaInput): DetalheDiaFaturamento {
  return {
    data: faturamento.data,
    total: Math.max(0, Number(faturamento.total) || 0),
    credito: Math.max(0, Number(faturamento.credito) || 0),
    debito: Math.max(0, Number(faturamento.debito) || 0),
    pix: Math.max(0, Number(faturamento.pix) || 0),
    dinheiro: Math.max(0, Number(faturamento.dinheiro) || 0),
  };
}

function agregarFaturamentoPorDia(faturamentos: FaturamentoDiaInput[]): Map<string, number> {
  const porData = new Map<string, number>();
  for (const item of faturamentos) {
    if (!item.data) continue;
    const valor = Math.max(0, Number(item.total) || 0);
    porData.set(item.data, (porData.get(item.data) ?? 0) + valor);
  }
  return porData;
}

function corParaSemantico(semantico: SemanticoBarra, temLancamento: boolean): string {
  if (!temLancamento) return coresEvolucaoFaturamento.vazio;
  if (semantico === 'positive') return coresEvolucaoFaturamento.acima;
  if (semantico === 'critical') return coresEvolucaoFaturamento.abaixo;
  return coresEvolucaoFaturamento.neutro;
}

export function classificarDiaVsMedia(faturamento: number, media: number): SemanticoBarra {
  if (media <= 0) return 'positive';
  const razao = faturamento / media;
  if (razao > LIMIAR_NEUTRO_SUPERIOR) return 'positive';
  if (razao < LIMIAR_NEUTRO_INFERIOR) return 'critical';
  return 'neutral';
}

function textoComparacaoMedia(diferenca: number, media: number, temLancamento: boolean): string {
  if (!temLancamento) return 'Sem lançamento neste dia';
  if (media <= 0) return 'Média ainda não calculada';
  if (Math.abs(diferenca) < 0.01) return 'Na média diária do mês';
  if (diferenca > 0) return `Acima da média diária em ${formatarMoeda(diferenca)}`;
  return `Abaixo da média diária em ${formatarMoeda(Math.abs(diferenca))}`;
}

/**
 * Monta a evolução com eixo X fixo cobrindo todos os dias do mês.
 * Dias sem lançamento permanecem com faturamento 0 (barra vazia).
 */
export function montarEvolucaoFaturamento(
  faturamentos: FaturamentoDiaInput[],
  mediaDiaria: number,
  mesReferencia: Date = new Date(),
): PontoEvolucaoFaturamento[] {
  const porData = agregarFaturamentoPorDia(faturamentos);
  const inicio = startOfMonth(mesReferencia);
  const fim = endOfMonth(mesReferencia);

  return eachDayOfInterval({ start: inicio, end: fim }).map((diaRef) => {
    const dataIso = format(diaRef, 'yyyy-MM-dd');
    const faturamento = porData.get(dataIso) ?? 0;
    const temLancamento = porData.has(dataIso);
    const dataCurta = format(diaRef, 'dd/MM', { locale: ptBR });
    const dia = format(diaRef, 'dd');
    const diferencaMedia = faturamento - mediaDiaria;
    const semantico = temLancamento
      ? classificarDiaVsMedia(faturamento, mediaDiaria)
      : 'neutral';

    return {
      dia,
      dataIso,
      dataCurta,
      rotuloEixo: dia,
      faturamento,
      mediaMensal: mediaDiaria,
      diferencaMedia,
      semantico,
      corBarra: corParaSemantico(semantico, temLancamento),
      textoComparacaoMedia: textoComparacaoMedia(diferencaMedia, mediaDiaria, temLancamento),
      temLancamento,
    };
  });
}

function pontosComLancamento(pontos: PontoEvolucaoFaturamento[]): PontoEvolucaoFaturamento[] {
  return pontos.filter((ponto) => ponto.temLancamento);
}

export function calcularResumoEvolucao(
  pontos: PontoEvolucaoFaturamento[],
  mediaDiaria: number,
): ResumoEvolucaoFaturamento | null {
  const comLancamento = pontosComLancamento(pontos);
  if (comLancamento.length === 0) return null;

  const maior = comLancamento.reduce((acc, ponto) =>
    ponto.faturamento > acc.faturamento ? ponto : acc,
  );
  const menor = comLancamento.reduce((acc, ponto) =>
    ponto.faturamento < acc.faturamento ? ponto : acc,
  );
  const diasAcimaMedia = comLancamento.filter((ponto) => ponto.faturamento > mediaDiaria).length;

  return {
    maiorValor: maior.faturamento,
    maiorDataCurta: maior.dataCurta,
    menorValor: menor.faturamento,
    menorDataCurta: menor.dataCurta,
    mediaDiaria,
    diasAcimaMedia,
    totalDias: comLancamento.length,
  };
}

function contarUltimosConsecutivosAbaixoMedia(pontos: PontoEvolucaoFaturamento[]): number {
  let count = 0;
  for (let i = pontos.length - 1; i >= 0; i -= 1) {
    if (pontos[i].faturamento < pontos[i].mediaMensal) count += 1;
    else break;
  }
  return count;
}

function tendenciaCrescenteUltimosDias(pontos: PontoEvolucaoFaturamento[], quantidade: number): boolean {
  if (pontos.length < quantidade) return false;
  const ultimos = pontos.slice(-quantidade);
  for (let i = 1; i < ultimos.length; i += 1) {
    if (ultimos[i].faturamento <= ultimos[i - 1].faturamento) return false;
  }
  return true;
}

function inicioMesExcelente(pontos: PontoEvolucaoFaturamento[]): boolean {
  if (pontos.length < 3 || pontos[0].mediaMensal <= 0) return false;
  return pontos.slice(0, 3).every((ponto) => ponto.faturamento > ponto.mediaMensal);
}

function faturamentoEstavel(pontos: PontoEvolucaoFaturamento[]): boolean {
  if (pontos.length < 3 || pontos[0].mediaMensal <= 0) return false;
  return pontos.every((ponto) => {
    const desvio = Math.abs(ponto.faturamento - ponto.mediaMensal) / ponto.mediaMensal;
    return desvio <= LIMIAR_ESTAVEL;
  });
}

function desempenhoCaiuNoMes(pontos: PontoEvolucaoFaturamento[]): boolean {
  if (pontos.length < 4) return false;
  const meio = Math.floor(pontos.length / 2);
  const primeiraMetade = pontos.slice(0, meio);
  const segundaMetade = pontos.slice(meio);
  const mediaPrimeira =
    primeiraMetade.reduce((acc, p) => acc + p.faturamento, 0) / primeiraMetade.length;
  const mediaSegunda =
    segundaMetade.reduce((acc, p) => acc + p.faturamento, 0) / segundaMetade.length;
  return mediaSegunda < mediaPrimeira * 0.9;
}

export function gerarFraseInsightEvolucao(
  pontos: PontoEvolucaoFaturamento[],
): FraseInsightEvolucao | null {
  const comLancamento = pontosComLancamento(pontos);
  if (comLancamento.length === 0) return null;

  if (comLancamento.length < 2) {
    return {
      texto: 'Sem histórico suficiente para comparação.',
      semantico: 'neutral',
    };
  }

  const media = comLancamento[0].mediaMensal;
  if (media <= 0) {
    return {
      texto: 'Sem histórico suficiente para comparação.',
      semantico: 'neutral',
    };
  }

  const ultimosAbaixo = contarUltimosConsecutivosAbaixoMedia(comLancamento);
  if (ultimosAbaixo >= 2) {
    const label = ultimosAbaixo === 2 ? 'dois' : String(ultimosAbaixo);
    return {
      texto:
        ultimosAbaixo === 2
          ? 'Os dois últimos dias ficaram abaixo da média do mês.'
          : `Os últimos ${label} dias ficaram abaixo da média do mês.`,
      semantico: 'attention',
    };
  }

  if (tendenciaCrescenteUltimosDias(comLancamento, 3)) {
    return {
      texto: 'Seu faturamento cresceu nos últimos três dias.',
      semantico: 'positive',
    };
  }

  if (inicioMesExcelente(comLancamento)) {
    return {
      texto: 'Você teve um excelente início de mês.',
      semantico: 'positive',
    };
  }

  if (desempenhoCaiuNoMes(comLancamento)) {
    return {
      texto: 'O desempenho caiu em relação ao início do mês.',
      semantico: 'attention',
    };
  }

  if (faturamentoEstavel(comLancamento)) {
    return {
      texto: 'O faturamento está estável.',
      semantico: 'neutral',
    };
  }

  const acima = comLancamento.filter((p) => p.faturamento > media).length;
  if (acima / comLancamento.length >= 0.6) {
    return {
      texto: `Você ficou acima da média em ${acima} de ${comLancamento.length} dias registrados.`,
      semantico: 'positive',
    };
  }

  return {
    texto: 'Acompanhe os dias abaixo da média para manter o ritmo de vendas.',
    semantico: 'neutral',
  };
}
