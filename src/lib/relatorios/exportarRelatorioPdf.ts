import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import type { DiaDestaque, ResultadoClassificacaoPeso, TotaisPorPagamento } from './relatorioMensalCalculos';
import { calcularPercentualParte } from './relatorioMensalCalculos';
import {
  criarDocumentoPdf,
  PDF_COR,
  PDF_PAGE,
  pdfAbrirCard,
  pdfCabecalho,
  pdfCardDestaqueIndicador,
  pdfCardResumoInteligente,
  pdfDesenharTabela,
  pdfFecharCard,
  pdfFundoPagina,
  pdfRodapes,
  pdfSemanticoCor,
  type PdfSemantico,
} from '@/lib/relatorios/pdf/templatePdf';

export type DadosExportacaoRelatorioPdf = {
  mesReferencia: Date;
  nomeNegocio?: string | null;
  faturamento: number;
  custosFixos: number;
  custosVariaveis: number;
  resultado: number;
  margem: number;
  ticketMedio: number;
  diasLancados: number;
  faturamentoPorPagamento: TotaisPorPagamento;
  custosPorPagamento: TotaisPorPagamento;
  metaFaturamentoMensal: number;
  percentualMeta: number;
  diferencaMetaFaltou: number;
  diferencaMetaSuperou: number;
  pesoCustosFixos: number;
  classificacaoPeso: ResultadoClassificacaoPeso;
  resumoGerencial: string;
  melhorDia: DiaDestaque | null;
  piorDia: DiaDestaque | null;
};

function moedaPdf(valor: number): string {
  return formatarMoeda(valor).replace(/\u00a0/g, ' ');
}

function pctPdf(valor: number): string {
  return formatarPorcentagem(valor);
}

function semanticoPeso(classificacao: ResultadoClassificacaoPeso['classificacao']): PdfSemantico {
  if (classificacao === 'excelente' || classificacao === 'bom') return 'positive';
  if (classificacao === 'atencao') return 'attention';
  return 'critical';
}

function semanticoResultado(resultado: number): PdfSemantico {
  if (resultado > 0) return 'positive';
  if (resultado < 0) return 'critical';
  return 'neutral';
}

function semanticoMargem(margem: number): PdfSemantico {
  if (margem >= 15) return 'positive';
  if (margem >= 10) return 'attention';
  if (margem < 0) return 'critical';
  return 'attention';
}

function semanticoMeta(percentual: number, temMeta: boolean): PdfSemantico {
  if (!temMeta) return 'neutral';
  if (percentual >= 100) return 'positive';
  if (percentual >= 70) return 'attention';
  return 'critical';
}

function linhasFormaPagamento(
  totais: TotaisPorPagamento,
  total: number,
): Array<Array<{ texto: string; cor?: typeof PDF_COR.text; bold?: boolean }>> {
  const itens: Array<{ rotulo: string; valor: number }> = [
    { rotulo: 'Crédito', valor: totais.credito },
    { rotulo: 'Débito', valor: totais.debito },
    { rotulo: 'PIX', valor: totais.pix },
    { rotulo: 'Dinheiro', valor: totais.dinheiro },
  ];
  return itens.map((item) => [
    { texto: item.rotulo },
    { texto: moedaPdf(item.valor), bold: true },
    {
      texto: pctPdf(calcularPercentualParte(item.valor, total)),
      cor: PDF_COR.muted,
    },
  ]);
}

export function exportarRelatorioPdf(dados: DadosExportacaoRelatorioPdf): void {
  const doc = criarDocumentoPdf();
  const periodo = format(dados.mesReferencia, "MMMM 'de' yyyy", { locale: ptBR });
  const agora = new Date();
  const emissao = format(agora, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  const custosTotais = dados.custosFixos + dados.custosVariaveis;
  const semPeso = semanticoPeso(dados.classificacaoPeso.classificacao);
  const semResultado = semanticoResultado(dados.resultado);

  pdfFundoPagina(doc);
  let y = pdfCabecalho(doc, {
    tituloRelatorio: 'Relatório Mensal',
    nomeNegocio: dados.nomeNegocio,
    mesReferencia: periodo,
    emissao,
  });

  // ——— Resumo do mês (card inteligente) ———
  y = pdfCardResumoInteligente(doc, y, {
    titulo: 'Resumo do mês',
    mensagem: dados.resumoGerencial,
    semantico: semResultado,
  });

  // ——— Indicadores ———
  {
    const rows = [
      [
        { texto: 'Faturamento' },
        { texto: moedaPdf(dados.faturamento), bold: true, cor: PDF_COR.positive },
      ],
      [
        { texto: 'Custos fixos' },
        { texto: moedaPdf(dados.custosFixos), bold: true },
      ],
      [
        { texto: 'Custos variáveis' },
        { texto: moedaPdf(dados.custosVariaveis), bold: true },
      ],
      [
        { texto: 'Custos totais' },
        { texto: moedaPdf(custosTotais), bold: true },
      ],
      [
        { texto: dados.resultado >= 0 ? 'Lucro' : 'Prejuízo' },
        {
          texto: moedaPdf(dados.resultado),
          bold: true,
          cor: pdfSemanticoCor(semResultado).fg,
        },
      ],
      [
        { texto: 'Margem' },
        {
          texto: pctPdf(dados.margem),
          bold: true,
          cor: pdfSemanticoCor(semanticoMargem(dados.margem)).fg,
        },
      ],
      [
        { texto: 'Peso dos custos fixos' },
        {
          texto: pctPdf(dados.pesoCustosFixos),
          bold: true,
          cor: pdfSemanticoCor(semPeso).fg,
        },
      ],
      [
        { texto: 'Média faturada por dia' },
        { texto: moedaPdf(dados.ticketMedio), bold: true },
      ],
      [
        { texto: 'Dias registrados' },
        { texto: String(dados.diasLancados), bold: true },
      ],
    ];

    const alturaTabela = 7 + rows.length * 7 + 2;
    const { cy, bottom } = pdfAbrirCard(doc, y, 'Indicadores', alturaTabela);
    pdfDesenharTabela(
      doc,
      cy,
      [
        { rotulo: 'Indicador', x: PDF_PAGE.margemX + PDF_PAGE.cardPad },
        {
          rotulo: 'Valor',
          x: PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad,
          align: 'right',
        },
      ],
      rows,
    );
    y = pdfFecharCard(bottom);
  }

  // ——— Destaques do mês ———
  if (dados.melhorDia || dados.piorDia) {
    const rows: Array<Array<{ texto: string; cor?: typeof PDF_COR.text; bold?: boolean }>> = [];
    if (dados.melhorDia) {
      rows.push([
        { texto: `Melhor dia (${dados.melhorDia.dataCurta})` },
        { texto: moedaPdf(dados.melhorDia.valor), bold: true, cor: PDF_COR.positive },
      ]);
    }
    if (dados.piorDia) {
      rows.push([
        { texto: `Pior dia (${dados.piorDia.dataCurta})` },
        { texto: moedaPdf(dados.piorDia.valor), bold: true, cor: PDF_COR.attention },
      ]);
    }
    const alturaTabela = 7 + rows.length * 7 + 2;
    const { cy, bottom } = pdfAbrirCard(doc, y, 'Destaques do mês', alturaTabela);
    pdfDesenharTabela(
      doc,
      cy,
      [
        { rotulo: 'Indicador', x: PDF_PAGE.margemX + PDF_PAGE.cardPad },
        {
          rotulo: 'Valor',
          x: PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad,
          align: 'right',
        },
      ],
      rows,
    );
    y = pdfFecharCard(bottom);
  }

  // ——— Metas ———
  if (dados.metaFaturamentoMensal > 0) {
    const semMeta = semanticoMeta(dados.percentualMeta, true);
    const rows: Array<Array<{ texto: string; cor?: typeof PDF_COR.text; bold?: boolean }>> = [
      [
        { texto: 'Meta' },
        { texto: moedaPdf(dados.metaFaturamentoMensal), bold: true },
      ],
      [
        { texto: 'Realizado' },
        { texto: moedaPdf(dados.faturamento), bold: true },
      ],
      [
        { texto: 'Atingido' },
        {
          texto: pctPdf(dados.percentualMeta),
          bold: true,
          cor: pdfSemanticoCor(semMeta).fg,
        },
      ],
    ];
    if (dados.diferencaMetaFaltou > 0) {
      rows.push([
        { texto: 'Faltaram' },
        {
          texto: moedaPdf(dados.diferencaMetaFaltou),
          bold: true,
          cor: PDF_COR.attention,
        },
      ]);
    }
    if (dados.diferencaMetaSuperou > 0) {
      rows.push([
        { texto: 'Superou a meta em' },
        {
          texto: moedaPdf(dados.diferencaMetaSuperou),
          bold: true,
          cor: PDF_COR.positive,
        },
      ]);
    }

    const alturaTabela = 7 + rows.length * 7 + 2;
    const { cy, bottom } = pdfAbrirCard(doc, y, 'Metas', alturaTabela);
    pdfDesenharTabela(
      doc,
      cy,
      [
        { rotulo: 'Indicador', x: PDF_PAGE.margemX + PDF_PAGE.cardPad },
        {
          rotulo: 'Valor',
          x: PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad,
          align: 'right',
        },
      ],
      rows,
    );
    y = pdfFecharCard(bottom);
  }

  // ——— Formas de pagamento ———
  {
    const rows = linhasFormaPagamento(dados.faturamentoPorPagamento, dados.faturamento);
    const alturaTabela = 7 + rows.length * 7 + 2;
    const { cy, bottom } = pdfAbrirCard(doc, y, 'Formas de pagamento', alturaTabela);
    pdfDesenharTabela(
      doc,
      cy,
      [
        { rotulo: 'Forma', x: PDF_PAGE.margemX + PDF_PAGE.cardPad },
        { rotulo: 'Valor', x: PDF_PAGE.margemX + 95 },
        {
          rotulo: 'Participação',
          x: PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad,
          align: 'right',
        },
      ],
      rows,
    );
    y = pdfFecharCard(bottom);
  }

  // ——— Custos por forma de pagamento ———
  {
    const rows = linhasFormaPagamento(dados.custosPorPagamento, dados.custosVariaveis);
    const alturaTabela = 7 + rows.length * 7 + 2;
    const { cy, bottom } = pdfAbrirCard(doc, y, 'Custos por forma de pagamento', alturaTabela);
    pdfDesenharTabela(
      doc,
      cy,
      [
        { rotulo: 'Forma', x: PDF_PAGE.margemX + PDF_PAGE.cardPad },
        { rotulo: 'Valor', x: PDF_PAGE.margemX + 95 },
        {
          rotulo: 'Participação',
          x: PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad,
          align: 'right',
        },
      ],
      rows,
    );
    y = pdfFecharCard(bottom);
  }

  // ——— Peso dos custos fixos (destaque) ———
  y = pdfCardDestaqueIndicador(doc, y, {
    titulo: 'Peso dos custos fixos',
    valor: pctPdf(dados.pesoCustosFixos),
    rotulo: dados.classificacaoPeso.rotulo,
    mensagem: dados.classificacaoPeso.mensagem,
    semantico: semPeso,
  });

  pdfRodapes(doc, emissao);
  doc.save(`relatorio-${format(dados.mesReferencia, 'yyyy-MM')}.pdf`);
}
