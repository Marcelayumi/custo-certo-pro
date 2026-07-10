import { jsPDF } from 'jspdf';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import type { DiaDestaque, ResultadoClassificacaoPeso, TotaisPorPagamento } from './relatorioMensalCalculos';
import { calcularPercentualParte } from './relatorioMensalCalculos';

export type DadosExportacaoRelatorioPdf = {
  mesReferencia: Date;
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

function linha(doc: jsPDF, y: number, left: string, right: string, bold = false): number {
  if (bold) doc.setFont('helvetica', 'bold');
  else doc.setFont('helvetica', 'normal');
  doc.text(left, 14, y);
  doc.text(right, 196, y, { align: 'right' });
  return y + 6;
}

function secao(doc: jsPDF, y: number, titulo: string): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(titulo, 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  return y + 8;
}

function formaPagamentoPdf(
  doc: jsPDF,
  y: number,
  rotulo: string,
  valor: number,
  total: number,
): number {
  const pct = calcularPercentualParte(valor, total);
  return linha(doc, y, rotulo, `${moedaPdf(valor)} (${pctPdf(pct)})`);
}

export function exportarRelatorioPdf(dados: DadosExportacaoRelatorioPdf): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const periodo = format(dados.mesReferencia, "MMMM 'de' yyyy", { locale: ptBR });
  const emissao = format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });

  let y = 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Relatório Mensal', 14, y);
  y += 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Período: ${periodo}`, 14, y);
  y += 12;

  y = secao(doc, y, 'Resumo do mês');
  y = linha(doc, y, 'Faturamento', moedaPdf(dados.faturamento));
  y = linha(doc, y, 'Custos Fixos', moedaPdf(dados.custosFixos));
  y = linha(doc, y, 'Custos Variáveis', moedaPdf(dados.custosVariaveis));
  y = linha(doc, y, dados.resultado >= 0 ? 'Lucro' : 'Prejuízo', moedaPdf(dados.resultado), true);
  y = linha(doc, y, 'Margem', pctPdf(dados.margem));
  y = linha(doc, y, 'Média faturada por dia', moedaPdf(dados.ticketMedio));
  y += 4;

  if (dados.melhorDia || dados.piorDia) {
    y = secao(doc, y, 'Destaques do mês');
    if (dados.melhorDia) {
      y = linha(doc, y, `Melhor dia (${dados.melhorDia.dataCurta})`, moedaPdf(dados.melhorDia.valor));
    }
    if (dados.piorDia) {
      y = linha(doc, y, `Pior dia (${dados.piorDia.dataCurta})`, moedaPdf(dados.piorDia.valor));
    }
    y += 4;
  }

  y = secao(doc, y, 'Formas de pagamento');
  y = formaPagamentoPdf(doc, y, 'Crédito', dados.faturamentoPorPagamento.credito, dados.faturamento);
  y = formaPagamentoPdf(doc, y, 'Débito', dados.faturamentoPorPagamento.debito, dados.faturamento);
  y = formaPagamentoPdf(doc, y, 'PIX', dados.faturamentoPorPagamento.pix, dados.faturamento);
  y = formaPagamentoPdf(doc, y, 'Dinheiro', dados.faturamentoPorPagamento.dinheiro, dados.faturamento);
  y += 4;

  y = secao(doc, y, 'Custos por forma de pagamento');
  y = formaPagamentoPdf(doc, y, 'Crédito', dados.custosPorPagamento.credito, dados.custosVariaveis);
  y = formaPagamentoPdf(doc, y, 'Débito', dados.custosPorPagamento.debito, dados.custosVariaveis);
  y = formaPagamentoPdf(doc, y, 'PIX', dados.custosPorPagamento.pix, dados.custosVariaveis);
  y = formaPagamentoPdf(doc, y, 'Dinheiro', dados.custosPorPagamento.dinheiro, dados.custosVariaveis);
  y += 4;

  if (dados.metaFaturamentoMensal > 0) {
    y = secao(doc, y, 'Meta x realizado');
    y = linha(doc, y, 'Meta', moedaPdf(dados.metaFaturamentoMensal));
    y = linha(doc, y, 'Realizado', moedaPdf(dados.faturamento));
    y = linha(doc, y, 'Atingido', pctPdf(dados.percentualMeta));
    if (dados.diferencaMetaFaltou > 0) {
      y = linha(doc, y, 'Faltaram', moedaPdf(dados.diferencaMetaFaltou));
    }
    if (dados.diferencaMetaSuperou > 0) {
      y = linha(doc, y, 'Superou a meta em', moedaPdf(dados.diferencaMetaSuperou));
    }
    y += 4;
  }

  y = secao(doc, y, 'Peso dos custos fixos');
  y = linha(doc, y, 'Percentual', pctPdf(dados.pesoCustosFixos));
  y = linha(doc, y, 'Classificação', dados.classificacaoPeso.rotulo);
  doc.setFontSize(9);
  doc.text(dados.classificacaoPeso.mensagem, 14, y);
  y += 10;
  doc.setFontSize(10);

  y = secao(doc, y, 'Resumo automático do mês');
  const resumoLinhas = doc.splitTextToSize(dados.resumoGerencial, 182);
  doc.text(resumoLinhas, 14, y);
  y += resumoLinhas.length * 5 + 8;

  doc.setFontSize(9);
  doc.text(`Data de emissão: ${emissao}`, 14, 280);
  doc.text('Relatório gerado automaticamente pelo CustoCerto.', 14, 286);

  const arquivo = `relatorio-${format(dados.mesReferencia, 'yyyy-MM')}.pdf`;
  doc.save(arquivo);
}
