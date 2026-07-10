import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatarMoeda } from '@/lib/formatters';

export const coresEvolucaoFaturamento = {
  acima: 'hsl(var(--positive-surface-foreground))',
  neutro: 'hsl(var(--neutral-surface-foreground))',
  abaixo: 'hsl(var(--critical-surface-foreground))',
  linhaMedia: 'hsl(var(--neutral-surface-foreground) / 0.35)',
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

function corParaSemantico(semantico: SemanticoBarra): string {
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

function textoComparacaoMedia(diferenca: number, media: number): string {
  if (media <= 0) return 'Média ainda não calculada';
  if (Math.abs(diferenca) < 0.01) return 'Na média diária do mês';
  if (diferenca > 0) return `Acima da média diária em ${formatarMoeda(diferenca)}`;
  return `Abaixo da média diária em ${formatarMoeda(Math.abs(diferenca))}`;
}

export function montarEvolucaoFaturamento(
  faturamentos: FaturamentoDiaInput[],
  mediaDiaria: number,
): PontoEvolucaoFaturamento[] {
  const porData = agregarFaturamentoPorDia(faturamentos);

  return [...porData.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dataIso, faturamento]) => {
      const dataRef = new Date(`${dataIso}T12:00:00`);
      const dataCurta = format(dataRef, 'dd/MM', { locale: ptBR });
      const dia = format(dataRef, 'dd');
      const rotuloEixo = format(dataRef, 'dd/MMM', { locale: ptBR }).toLowerCase();
      const diferencaMedia = faturamento - mediaDiaria;
      const semantico = classificarDiaVsMedia(faturamento, mediaDiaria);

      return {
        dia,
        dataIso,
        dataCurta,
        rotuloEixo,
        faturamento,
        mediaMensal: mediaDiaria,
        diferencaMedia,
        semantico,
        corBarra: corParaSemantico(semantico),
        textoComparacaoMedia: textoComparacaoMedia(diferencaMedia, mediaDiaria),
      };
    });
}

export function calcularResumoEvolucao(
  pontos: PontoEvolucaoFaturamento[],
  mediaDiaria: number,
): ResumoEvolucaoFaturamento | null {
  if (pontos.length === 0) return null;

  const maior = pontos.reduce((acc, ponto) => (ponto.faturamento > acc.faturamento ? ponto : acc));
  const menor = pontos.reduce((acc, ponto) => (ponto.faturamento < acc.faturamento ? ponto : acc));
  const diasAcimaMedia = pontos.filter((ponto) => ponto.faturamento > mediaDiaria).length;

  return {
    maiorValor: maior.faturamento,
    maiorDataCurta: maior.dataCurta,
    menorValor: menor.faturamento,
    menorDataCurta: menor.dataCurta,
    mediaDiaria,
    diasAcimaMedia,
    totalDias: pontos.length,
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
  if (pontos.length === 0) return null;

  const ultimosAbaixo = contarUltimosConsecutivosAbaixoMedia(pontos);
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

  if (tendenciaCrescenteUltimosDias(pontos, 3)) {
    return {
      texto: 'Seu faturamento cresceu nos últimos três dias.',
      semantico: 'positive',
    };
  }

  if (inicioMesExcelente(pontos)) {
    return {
      texto: 'Você teve um excelente início de mês.',
      semantico: 'positive',
    };
  }

  if (desempenhoCaiuNoMes(pontos)) {
    return {
      texto: 'O desempenho caiu em relação ao início do mês.',
      semantico: 'attention',
    };
  }

  if (faturamentoEstavel(pontos)) {
    return {
      texto: 'O faturamento está estável.',
      semantico: 'neutral',
    };
  }

  const media = pontos[0].mediaMensal;
  const acima = pontos.filter((p) => p.faturamento > media).length;
  if (acima / pontos.length >= 0.6) {
    return {
      texto: `Você ficou acima da média em ${acima} de ${pontos.length} dias registrados.`,
      semantico: 'positive',
    };
  }

  return {
    texto: 'Acompanhe os dias abaixo da média para manter o ritmo de vendas.',
    semantico: 'neutral',
  };
}
