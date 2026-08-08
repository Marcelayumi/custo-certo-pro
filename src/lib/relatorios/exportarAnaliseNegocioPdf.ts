import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatarPorcentagem } from '@/lib/formatters';
import type { AnaliseCatalogoCompleta, DestaqueProduto } from '@/lib/relatorios/analiseCatalogo';
import {
  avaliarValorPortfolio,
  formatarValorRanking,
  nomeProdutoDestaque,
  rotuloCategoriaProduto,
  type SemanticoPortfolio,
} from '@/lib/relatorios/analiseCatalogo';
import type {
  IndicadoresSaudeNegocio,
  OrientacaoAnaliseNegocio,
  ResumoAssistenteAnaliseNegocio,
} from '@/lib/relatorios/assistenteAnaliseNegocio';
import {
  criarDocumentoPdf,
  PDF_COR,
  PDF_PAGE,
  pdfAbrirCard,
  pdfBarraPercentual,
  pdfCabecalho,
  pdfDesenharTabela,
  pdfFecharCard,
  pdfFundoPagina,
  pdfGarantirEspaco,
  pdfRodapes,
  pdfRotuloClassificacao,
  pdfSemanticoCor,
  pdfSetFill,
  pdfSetStroke,
  pdfSetText,
  type PdfRgb,
  type PdfSemantico,
} from '@/lib/relatorios/pdf/templatePdf';

const MSG_DADOS_INSUFICIENTES = 'Dados insuficientes para comparação.';
/** Espaçamento entre cards um pouco mais compacto neste relatório. */
const GAP_CARD = 5;

type FaixaPrioridadePdf = 'alta' | 'media' | 'baixa';

type GrupoPrioridadePdf = {
  faixa: FaixaPrioridadePdf;
  titulo: string;
  semantico: PdfSemantico;
  itens: OrientacaoAnaliseNegocio[];
};

type LinhaRankingPdf = {
  indicador: string;
  destaque: DestaqueProduto;
  tipo: 'margem' | 'lucro';
  papel: 'maior' | 'menor';
};

function portfolioCor(sem: SemanticoPortfolio): PdfRgb {
  if (sem === 'positive') return PDF_COR.positive;
  if (sem === 'attention') return PDF_COR.attention;
  return PDF_COR.critical;
}

function portfolioFundo(sem: SemanticoPortfolio): PdfRgb {
  if (sem === 'positive') return PDF_COR.positiveBg;
  if (sem === 'critical') return PDF_COR.criticalBg;
  return PDF_COR.attentionBg;
}

function semanticoCadastro(pct: number): PdfSemantico {
  if (pct >= 90) return 'positive';
  if (pct >= 60) return 'attention';
  return 'critical';
}

function semanticoLucrativos(pct: number, temDados: boolean): PdfSemantico {
  if (!temDados) return 'neutral';
  if (pct >= 80) return 'positive';
  if (pct >= 50) return 'attention';
  return 'critical';
}

function semanticoMargemMedia(valor: number | null): PdfSemantico {
  if (valor == null) return 'neutral';
  if (valor >= 15) return 'positive';
  if (valor >= 10) return 'attention';
  return 'critical';
}

function semanticoCompletude(parte: number, total: number): PdfSemantico {
  if (total <= 0) return 'neutral';
  return semanticoCadastro((parte / total) * 100);
}

/** Agrupa visualmente as orientações existentes (sem alterar textos ou regras). */
function agruparOrientacoesPorPrioridade(
  orientacoes: OrientacaoAnaliseNegocio[],
): GrupoPrioridadePdf[] {
  const buckets: Record<FaixaPrioridadePdf, OrientacaoAnaliseNegocio[]> = {
    alta: [],
    media: [],
    baixa: [],
  };

  for (const item of orientacoes) {
    const t = item.texto.toLowerCase();
    if (item.semantico === 'critical' || t.includes('margem negativa') || t.includes('prejuízo')) {
      buckets.alta.push(item);
    } else if (
      t.includes('sem preço') ||
      t.includes('custos desatualizados') ||
      t.includes('margem abaixo')
    ) {
      buckets.media.push(item);
    } else if (item.semantico === 'neutral' || t.includes('sem ficha') || t.includes('sem categoria')) {
      buckets.baixa.push(item);
    } else {
      buckets.media.push(item);
    }
  }

  const meta: Array<{
    faixa: FaixaPrioridadePdf;
    titulo: string;
    semantico: PdfSemantico;
  }> = [
    { faixa: 'alta', titulo: 'PRIORIDADE ALTA', semantico: 'critical' },
    { faixa: 'media', titulo: 'PRIORIDADE MÉDIA', semantico: 'attention' },
    { faixa: 'baixa', titulo: 'PRIORIDADE BAIXA', semantico: 'neutral' },
  ];

  return meta
    .map((m) => ({
      ...m,
      itens: buckets[m.faixa],
    }))
    .filter((g) => g.itens.length > 0);
}

function desenharAssistenteComPrioridades(
  doc: ReturnType<typeof criarDocumentoPdf>,
  y: number,
  assistente: ResumoAssistenteAnaliseNegocio,
): number {
  const cores = pdfSemanticoCor(assistente.semantico);
  const msgLinhas = doc.splitTextToSize(
    assistente.mensagemPrincipal.replace(/\n+/g, ' '),
    PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2 - 12,
  );
  const grupos = agruparOrientacoesPorPrioridade(assistente.orientacoes);

  let alturaConteudo = 14 + msgLinhas.length * 4.5;
  if (grupos.length === 0 && assistente.orientacoes.length === 0) {
    alturaConteudo += 2;
  }
  for (const grupo of grupos) {
    alturaConteudo += 7 + grupo.itens.length * 5.2 + 2;
  }

  const alturaCard = PDF_PAGE.cardPad * 2 + alturaConteudo;
  const top = pdfGarantirEspaco(doc, y, alturaCard + 2);

  pdfSetFill(doc, PDF_COR.shadow);
  doc.roundedRect(PDF_PAGE.margemX + 0.7, top + 0.7, PDF_PAGE.larguraUtil, alturaCard, 2.5, 2.5, 'F');
  pdfSetFill(doc, cores.bg);
  doc.roundedRect(PDF_PAGE.margemX, top, PDF_PAGE.larguraUtil, alturaCard, 2.5, 2.5, 'F');
  pdfSetStroke(doc, cores.fg);
  doc.setLineWidth(0.5);
  doc.roundedRect(PDF_PAGE.margemX, top, PDF_PAGE.larguraUtil, alturaCard, 2.5, 2.5, 'S');

  let cy = top + 8;
  pdfSetFill(doc, cores.fg);
  doc.circle(PDF_PAGE.margemX + PDF_PAGE.cardPad + 3.2, cy - 1.2, 3.4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  pdfSetText(doc, PDF_COR.white);
  doc.text('i', PDF_PAGE.margemX + PDF_PAGE.cardPad + 3.2, cy + 0.6, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  pdfSetText(doc, cores.fg);
  doc.text('Assistente Inteligente', PDF_PAGE.margemX + PDF_PAGE.cardPad + 10, cy);

  cy += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  pdfSetText(doc, PDF_COR.text);
  doc.text(msgLinhas, PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);
  cy += msgLinhas.length * 4.5 + 3;

  for (let gi = 0; gi < grupos.length; gi += 1) {
    const grupo = grupos[gi];
    const corGrupo = pdfSemanticoCor(grupo.semantico);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    pdfSetText(doc, corGrupo.fg);
    doc.text(grupo.titulo, PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);
    cy += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const item of grupo.itens) {
      pdfSetText(doc, corGrupo.fg);
      const linha = doc.splitTextToSize(
        `• ${item.texto}`,
        PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2,
      );
      doc.text(linha[0], PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);
      cy += 5.2;
    }

    if (gi < grupos.length - 1) {
      cy += 1.5;
      pdfSetStroke(doc, PDF_COR.line);
      doc.setLineWidth(0.25);
      doc.line(
        PDF_PAGE.margemX + PDF_PAGE.cardPad,
        cy - 1,
        PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad,
        cy - 1,
      );
      cy += 2.5;
    }
  }

  return top + alturaCard + GAP_CARD;
}

export function exportarAnaliseNegocioPdf(
  analise: AnaliseCatalogoCompleta,
  assistente: ResumoAssistenteAnaliseNegocio,
  indicadores: IndicadoresSaudeNegocio,
  nomeEmpresa?: string,
): void {
  const doc = criarDocumentoPdf();
  const agora = new Date();
  const emissao = format(agora, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  const mesReferencia = format(agora, "MMMM 'de' yyyy", { locale: ptBR });

  pdfFundoPagina(doc);
  let y = pdfCabecalho(doc, {
    tituloRelatorio: 'Análise do Negócio',
    nomeNegocio: nomeEmpresa,
    mesReferencia,
    emissao,
  });

  // ——— Assistente Inteligente (por prioridade) ———
  y = desenharAssistenteComPrioridades(doc, y, assistente);

  // ——— Saúde do Negócio ———
  {
    const semCadastro = semanticoCadastro(indicadores.percentualCadastro);
    const semLucrativos = semanticoLucrativos(
      indicadores.percentualLucrativos,
      indicadores.produtosComMargem > 0,
    );
    const semMargemNeg = indicadores.margemNegativa > 0 ? 'critical' : 'positive';
    const semMargemMedia = semanticoMargemMedia(indicadores.margemMediaCatalogo);
    const semPrecificados = semanticoCompletude(
      indicadores.precificados,
      indicadores.totalVendaveis,
    );
    const semFicha = semanticoCompletude(
      indicadores.comFichaProduzidos,
      indicadores.totalProduzidos,
    );

    const rows = [
      {
        celulas: [
          { texto: 'Cadastro completo' },
          {
            texto: formatarPorcentagem(indicadores.percentualCadastro),
            bold: true,
            cor: pdfSemanticoCor(semCadastro).fg,
          },
          {
            texto: pdfRotuloClassificacao(semCadastro),
            bold: true,
            cor: pdfSemanticoCor(semCadastro).fg,
          },
        ],
      },
      {
        celulas: [
          { texto: 'Produtos lucrativos' },
          {
            texto:
              indicadores.produtosComMargem > 0
                ? `${indicadores.produtosLucrativos} de ${indicadores.produtosComMargem} (${formatarPorcentagem(indicadores.percentualLucrativos)})`
                : '—',
            bold: true,
            cor: pdfSemanticoCor(semLucrativos).fg,
          },
          {
            texto: pdfRotuloClassificacao(semLucrativos),
            bold: true,
            cor: pdfSemanticoCor(semLucrativos).fg,
          },
        ],
      },
      {
        celulas: [
          { texto: 'Margem negativa' },
          {
            texto: String(indicadores.margemNegativa),
            bold: true,
            cor: pdfSemanticoCor(semMargemNeg).fg,
          },
          {
            texto: pdfRotuloClassificacao(semMargemNeg),
            bold: true,
            cor: pdfSemanticoCor(semMargemNeg).fg,
          },
        ],
      },
      {
        celulas: [
          { texto: 'Margem média do catálogo' },
          {
            texto:
              indicadores.margemMediaCatalogo != null
                ? formatarPorcentagem(indicadores.margemMediaCatalogo)
                : '—',
            bold: true,
            cor: pdfSemanticoCor(semMargemMedia).fg,
          },
          {
            texto: pdfRotuloClassificacao(semMargemMedia),
            bold: true,
            cor: pdfSemanticoCor(semMargemMedia).fg,
          },
        ],
      },
      {
        celulas: [
          { texto: 'Produtos precificados' },
          {
            texto:
              indicadores.totalVendaveis > 0
                ? `${indicadores.precificados} de ${indicadores.totalVendaveis}`
                : '—',
            bold: true,
          },
          {
            texto: pdfRotuloClassificacao(semPrecificados),
            bold: true,
            cor: pdfSemanticoCor(semPrecificados).fg,
          },
        ],
      },
      {
        celulas: [
          { texto: 'Produtos com ficha' },
          {
            texto:
              indicadores.totalProduzidos > 0
                ? `${indicadores.comFichaProduzidos} de ${indicadores.totalProduzidos}`
                : '—',
            bold: true,
          },
          {
            texto: pdfRotuloClassificacao(semFicha),
            bold: true,
            cor: pdfSemanticoCor(semFicha).fg,
          },
        ],
      },
    ];

    const alturaTabela = 7 + rows.length * 7 + 2;
    const { cy, bottom } = pdfAbrirCard(doc, y, 'Saúde do Negócio', alturaTabela);
    pdfDesenharTabela(
      doc,
      cy,
      [
        { rotulo: 'Indicador', x: PDF_PAGE.margemX + PDF_PAGE.cardPad },
        { rotulo: 'Valor', x: PDF_PAGE.margemX + 108 },
        {
          rotulo: 'Classificação',
          x: PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad,
          align: 'right',
        },
      ],
      rows,
    );
    y = pdfFecharCard(bottom, GAP_CARD);
  }

  // ——— Distribuição por categoria ———
  {
    const totalCat = analise.porCategoria.reduce((acc, c) => acc + c.quantidade, 0);
    const cats = analise.porCategoria.filter((c) => c.quantidade > 0);
    const alturaConteudo = cats.length === 0 ? 10 : 7 + cats.length * 8 + 2;
    const { cy: cy0, bottom } = pdfAbrirCard(doc, y, 'Distribuição por Categoria', alturaConteudo);
    let cy = cy0;

    if (cats.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      pdfSetText(doc, PDF_COR.muted);
      doc.text('Nenhuma categoria com produtos cadastrados.', PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);
    } else {
      const xInd = PDF_PAGE.margemX + PDF_PAGE.cardPad;
      const xQtd = PDF_PAGE.margemX + 78;
      const xPct = PDF_PAGE.margemX + 108;
      const xBar = PDF_PAGE.margemX + 128;
      const barW = 52;

      pdfSetFill(doc, PDF_COR.altRow);
      doc.rect(xInd - 1, cy - 4.5, PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2 + 2, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      pdfSetText(doc, PDF_COR.muted);
      doc.text('Categoria', xInd, cy);
      doc.text('Qtd', xQtd, cy);
      doc.text('%', xPct, cy);
      doc.text('Participação', xBar, cy);
      cy += 6;

      cats.forEach((cat, i) => {
        if (i % 2 === 1) {
          pdfSetFill(doc, PDF_COR.altRow);
          doc.rect(xInd - 1, cy - 4, PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2 + 2, 8, 'F');
        }
        const pct = totalCat > 0 ? (cat.quantidade / totalCat) * 100 : 0;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        pdfSetText(doc, PDF_COR.text);
        doc.text(cat.rotulo, xInd, cy);
        doc.text(String(cat.quantidade), xQtd, cy);
        doc.text(formatarPorcentagem(pct), xPct, cy);
        pdfBarraPercentual(doc, xBar, cy, barW, pct);
        cy += 8;
      });
    }

    y = pdfFecharCard(bottom, GAP_CARD);
  }

  // ——— Destaques das categorias ———
  {
    const { rankings } = analise;
    const linhasCat: Array<Array<{ texto: string; cor?: PdfRgb; bold?: boolean }>> = [];
    if (rankings.maiorMargemMedia) {
      linhasCat.push([
        { texto: 'Maior margem média' },
        {
          texto: `${rankings.maiorMargemMedia.rotulo} (${formatarPorcentagem(rankings.maiorMargemMedia.margemMedia ?? 0)})`,
          bold: true,
          cor: PDF_COR.positive,
        },
      ]);
    }
    if (rankings.menorMargemMedia) {
      linhasCat.push([
        { texto: 'Menor margem média' },
        {
          texto: `${rankings.menorMargemMedia.rotulo} (${formatarPorcentagem(rankings.menorMargemMedia.margemMedia ?? 0)})`,
          bold: true,
          cor: PDF_COR.attention,
        },
      ]);
    } else if (!rankings.comparacaoMargemValida) {
      linhasCat.push([
        { texto: 'Menor margem média' },
        { texto: MSG_DADOS_INSUFICIENTES, cor: PDF_COR.muted },
      ]);
    }
    if (rankings.maiorQuantidade) {
      linhasCat.push([
        { texto: 'Maior quantidade' },
        {
          texto: `${rankings.maiorQuantidade.rotulo} (${rankings.maiorQuantidade.quantidade})`,
          bold: true,
        },
      ]);
    }
    if (rankings.maiorFaturamento) {
      linhasCat.push([
        { texto: 'Maior faturamento de catálogo' },
        { texto: rankings.maiorFaturamento.rotulo, bold: true, cor: PDF_COR.positive },
      ]);
    } else if (!rankings.comparacaoFaturamentoValida) {
      linhasCat.push([
        { texto: 'Maior faturamento de catálogo' },
        { texto: MSG_DADOS_INSUFICIENTES, cor: PDF_COR.muted },
      ]);
    }

    const alturaConteudo = linhasCat.length === 0 ? 10 : 7 + linhasCat.length * 7 + 2;
    const { cy, bottom } = pdfAbrirCard(doc, y, 'Destaques das Categorias', alturaConteudo);

    if (linhasCat.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      pdfSetText(doc, PDF_COR.muted);
      doc.text(MSG_DADOS_INSUFICIENTES, PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);
    } else {
      pdfDesenharTabela(
        doc,
        cy,
        [
          { rotulo: 'Indicador', x: PDF_PAGE.margemX + PDF_PAGE.cardPad },
          {
            rotulo: 'Resultado',
            x: PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad,
            align: 'right',
          },
        ],
        linhasCat,
      );
    }

    y = pdfFecharCard(bottom, GAP_CARD);
  }

  // ——— Resumo do Portfólio ———
  {
    const { destaquesProdutos } = analise;
    const linhasRanking: LinhaRankingPdf[] = [];

    if (destaquesProdutos.menorMargem.comparacaoValida) {
      linhasRanking.push(
        {
          indicador: 'Maior margem',
          destaque: destaquesProdutos.maiorMargem,
          tipo: 'margem',
          papel: 'maior',
        },
        {
          indicador: 'Menor margem',
          destaque: destaquesProdutos.menorMargem,
          tipo: 'margem',
          papel: 'menor',
        },
      );
    }
    if (destaquesProdutos.menosLucrativo.comparacaoValida) {
      linhasRanking.push(
        {
          indicador: 'Maior lucro unitário',
          destaque: destaquesProdutos.maisLucrativo,
          tipo: 'lucro',
          papel: 'maior',
        },
        {
          indicador: 'Menor lucro unitário',
          destaque: destaquesProdutos.menosLucrativo,
          tipo: 'lucro',
          papel: 'menor',
        },
      );
    }

    const rowH = 11;
    const alturaConteudo =
      linhasRanking.length === 0 ? 16 : 7 + linhasRanking.length * rowH + 2;
    const { cy: cy0, bottom } = pdfAbrirCard(doc, y, 'Resumo do Portfólio', alturaConteudo);
    let cy = cy0;

    if (linhasRanking.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      pdfSetText(doc, PDF_COR.muted);
      const msg = doc.splitTextToSize(
        'Ainda não existem produtos suficientes para comparar margem e lucratividade entre os produtos.',
        PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2,
      );
      doc.text(msg, PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);
    } else {
      const xInd = PDF_PAGE.margemX + PDF_PAGE.cardPad;
      const xProd = PDF_PAGE.margemX + 48;
      const xCat = PDF_PAGE.margemX + 98;
      const xVal = PDF_PAGE.margemX + 136;
      const xAval = PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad;
      const larguraLinha = PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2 + 2;

      pdfSetFill(doc, PDF_COR.altRow);
      doc.rect(xInd - 1, cy - 4.5, larguraLinha, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      pdfSetText(doc, PDF_COR.muted);
      doc.text('Indicador', xInd, cy);
      doc.text('Produto', xProd, cy);
      doc.text('Categoria', xCat, cy);
      doc.text('Valor', xVal, cy);
      doc.text('Avaliação', xAval, cy, { align: 'right' });
      cy += 7;

      linhasRanking.forEach((linha) => {
        const produto = linha.destaque.produto;
        const nome = nomeProdutoDestaque(produto);
        const categoria = produto ? rotuloCategoriaProduto(produto) ?? '—' : '—';
        const valor = formatarValorRanking(linha.tipo, linha.destaque.valor);
        const aval = avaliarValorPortfolio(linha.tipo, linha.destaque.valor, linha.papel);

        pdfSetFill(doc, portfolioFundo(aval.semantico));
        doc.rect(xInd - 1, cy - 4, larguraLinha, rowH, 'F');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        pdfSetText(doc, PDF_COR.muted);
        doc.text(doc.splitTextToSize(linha.indicador, 34)[0], xInd, cy);

        pdfSetText(doc, PDF_COR.text);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.text(doc.splitTextToSize(nome, 46)[0], xProd, cy);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        pdfSetText(doc, PDF_COR.muted);
        doc.text(categoria, xProd, cy + 3.5);

        doc.setFontSize(8);
        doc.text(categoria, xCat, cy);
        pdfSetText(doc, PDF_COR.text);
        doc.setFont('helvetica', 'bold');
        doc.text(valor, xVal, cy);
        pdfSetText(doc, portfolioCor(aval.semantico));
        doc.text(aval.rotulo, xAval, cy, { align: 'right' });
        cy += rowH;
      });
    }

    y = pdfFecharCard(bottom, GAP_CARD);
  }

  pdfRodapes(doc, emissao);
  doc.save(`analise-negocio-${format(agora, 'yyyy-MM-dd')}.pdf`);
}
