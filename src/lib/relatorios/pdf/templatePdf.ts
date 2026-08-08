import { jsPDF } from 'jspdf';

/** Identidade visual CustoCerto (tokens aproximados do tema). */
export const PDF_COR = {
  primary: [236, 120, 44] as PdfRgb,
  primarySoft: [255, 244, 235] as PdfRgb,
  positive: [31, 122, 61] as PdfRgb,
  positiveBg: [230, 245, 234] as PdfRgb,
  attention: [166, 118, 8] as PdfRgb,
  attentionBg: [255, 246, 220] as PdfRgb,
  critical: [184, 30, 30] as PdfRgb,
  criticalBg: [254, 236, 236] as PdfRgb,
  neutral: [77, 112, 139] as PdfRgb,
  neutralBg: [236, 242, 247] as PdfRgb,
  text: [28, 28, 30] as PdfRgb,
  muted: [110, 110, 118] as PdfRgb,
  border: [220, 222, 228] as PdfRgb,
  altRow: [248, 249, 251] as PdfRgb,
  white: [255, 255, 255] as PdfRgb,
  line: [230, 232, 236] as PdfRgb,
  pageBg: [245, 246, 248] as PdfRgb,
  shadow: [228, 230, 234] as PdfRgb,
} as const;

export const PDF_PAGE = {
  margemX: 14,
  margemTopo: 16,
  margemRodape: 18,
  larguraUtil: 182,
  cardPad: 5,
  cardGap: 5.5,
  pageBottom: 280,
  pageW: 210,
  pageH: 297,
} as const;

export type PdfRgb = [number, number, number];
export type PdfSemantico = 'positive' | 'attention' | 'critical' | 'neutral';

export type PdfCabecalhoInput = {
  tituloRelatorio: string;
  nomeNegocio?: string | null;
  mesReferencia: string;
  emissao: string;
  /** Linha secundária sob o logo. */
  subtituloMarca?: string;
};

export type PdfCelula = {
  texto: string;
  cor?: PdfRgb;
  bold?: boolean;
};

export type PdfColuna = {
  rotulo: string;
  x: number;
  align?: 'left' | 'right' | 'center';
  width?: number;
};

export type PdfLinhaTabela = {
  celulas: PdfCelula[];
  /** Fundo suave da linha (ex.: destaque semântico). */
  fundo?: PdfRgb;
};

export function pdfRotuloClassificacao(sem: PdfSemantico): string {
  if (sem === 'positive') return 'Excelente';
  if (sem === 'attention') return 'Atenção';
  if (sem === 'critical') return 'Crítico';
  return '—';
}

export function criarDocumentoPdf(): jsPDF {
  return new jsPDF({ unit: 'mm', format: 'a4' });
}

export function pdfSetFill(doc: jsPDF, cor: PdfRgb): void {
  doc.setFillColor(cor[0], cor[1], cor[2]);
}

export function pdfSetStroke(doc: jsPDF, cor: PdfRgb): void {
  doc.setDrawColor(cor[0], cor[1], cor[2]);
}

export function pdfSetText(doc: jsPDF, cor: PdfRgb): void {
  doc.setTextColor(cor[0], cor[1], cor[2]);
}

export function pdfSemanticoCor(sem: PdfSemantico): { fg: PdfRgb; bg: PdfRgb } {
  if (sem === 'positive') return { fg: PDF_COR.positive, bg: PDF_COR.positiveBg };
  if (sem === 'attention') return { fg: PDF_COR.attention, bg: PDF_COR.attentionBg };
  if (sem === 'critical') return { fg: PDF_COR.critical, bg: PDF_COR.criticalBg };
  return { fg: PDF_COR.neutral, bg: PDF_COR.neutralBg };
}

export function pdfDesenharLogo(doc: jsPDF, x: number, y: number): void {
  pdfSetFill(doc, PDF_COR.primary);
  doc.roundedRect(x, y, 10, 10, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  pdfSetText(doc, PDF_COR.white);
  doc.text('C', x + 5, y + 7, { align: 'center' });
}

export function pdfFundoPagina(doc: jsPDF): void {
  pdfSetFill(doc, PDF_COR.pageBg);
  doc.rect(0, 0, PDF_PAGE.pageW, PDF_PAGE.pageH, 'F');
}

export function pdfGarantirEspaco(doc: jsPDF, y: number, necessario: number): number {
  if (y + necessario > PDF_PAGE.pageBottom) {
    doc.addPage();
    pdfFundoPagina(doc);
    return PDF_PAGE.margemTopo;
  }
  return y;
}

/** Cabeçalho institucional padrão de todos os PDFs. */
export function pdfCabecalho(doc: jsPDF, input: PdfCabecalhoInput): number {
  const headerH = 48;
  pdfSetFill(doc, PDF_COR.white);
  doc.roundedRect(PDF_PAGE.margemX, PDF_PAGE.margemTopo - 4, PDF_PAGE.larguraUtil, headerH, 2.5, 2.5, 'F');
  pdfSetStroke(doc, PDF_COR.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(PDF_PAGE.margemX, PDF_PAGE.margemTopo - 4, PDF_PAGE.larguraUtil, headerH, 2.5, 2.5, 'S');

  let y = PDF_PAGE.margemTopo + 2;
  pdfDesenharLogo(doc, PDF_PAGE.margemX + PDF_PAGE.cardPad, y - 1);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  pdfSetText(doc, PDF_COR.primary);
  doc.text('CustoCerto', PDF_PAGE.margemX + PDF_PAGE.cardPad + 13, y + 3);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  pdfSetText(doc, PDF_COR.muted);
  doc.text(
    input.subtituloMarca ?? 'Central de Inteligência do Negócio',
    PDF_PAGE.margemX + PDF_PAGE.cardPad + 13,
    y + 7.5,
  );

  y += 15;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  pdfSetText(doc, PDF_COR.text);
  doc.text(input.tituloRelatorio.toUpperCase(), PDF_PAGE.margemX + PDF_PAGE.cardPad, y);

  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  pdfSetText(doc, PDF_COR.muted);
  doc.text(
    `Negócio: ${input.nomeNegocio?.trim() || '—'}`,
    PDF_PAGE.margemX + PDF_PAGE.cardPad,
    y,
  );
  y += 4.2;
  doc.text(`Mês de referência: ${input.mesReferencia}`, PDF_PAGE.margemX + PDF_PAGE.cardPad, y);
  y += 4.2;
  doc.text(`Data de emissão: ${input.emissao}`, PDF_PAGE.margemX + PDF_PAGE.cardPad, y);

  const lineY = PDF_PAGE.margemTopo - 4 + headerH - 3;
  pdfSetStroke(doc, PDF_COR.primary);
  doc.setLineWidth(0.7);
  doc.line(
    PDF_PAGE.margemX + PDF_PAGE.cardPad,
    lineY,
    PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad,
    lineY,
  );

  return PDF_PAGE.margemTopo - 4 + headerH + PDF_PAGE.cardGap;
}

export function pdfTituloSecao(doc: jsPDF, texto: string, x: number, y: number): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  pdfSetText(doc, PDF_COR.primary);
  doc.text(texto, x, y);
  return y + 6.5;
}

export function pdfAbrirCard(
  doc: jsPDF,
  y: number,
  titulo: string,
  alturaConteudo: number,
): { top: number; cy: number; bottom: number } {
  const alturaTitulo = 10;
  const altura = PDF_PAGE.cardPad * 2 + alturaTitulo + Math.max(alturaConteudo, 8);
  const top = pdfGarantirEspaco(doc, y, altura + 2);

  pdfSetFill(doc, PDF_COR.shadow);
  doc.roundedRect(PDF_PAGE.margemX + 0.7, top + 0.7, PDF_PAGE.larguraUtil, altura, 2.5, 2.5, 'F');
  pdfSetFill(doc, PDF_COR.white);
  doc.roundedRect(PDF_PAGE.margemX, top, PDF_PAGE.larguraUtil, altura, 2.5, 2.5, 'F');
  pdfSetStroke(doc, PDF_COR.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(PDF_PAGE.margemX, top, PDF_PAGE.larguraUtil, altura, 2.5, 2.5, 'S');

  const cy =
    pdfTituloSecao(doc, titulo, PDF_PAGE.margemX + PDF_PAGE.cardPad, top + PDF_PAGE.cardPad + 4) + 1;
  return { top, cy, bottom: top + altura };
}

export function pdfFecharCard(bottom: number, gap: number = PDF_PAGE.cardGap): number {
  return bottom + gap;
}

function pdfIconeAssistente(doc: jsPDF, x: number, y: number, cor: PdfRgb): void {
  pdfSetFill(doc, cor);
  doc.circle(x + 3.2, y - 1.2, 3.4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  pdfSetText(doc, PDF_COR.white);
  doc.text('i', x + 3.2, y + 0.6, { align: 'center' });
}

/** Card semântico no estilo Assistente Inteligente. */
export function pdfCardResumoInteligente(
  doc: jsPDF,
  y: number,
  opts: {
    titulo: string;
    mensagem: string;
    bullets?: Array<string | { texto: string; semantico?: PdfSemantico }>;
    semantico: PdfSemantico;
  },
): number {
  const cores = pdfSemanticoCor(opts.semantico);
  const msgLinhas = doc.splitTextToSize(
    opts.mensagem.replace(/\n+/g, ' '),
    PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2 - 12,
  );
  const bullets = (opts.bullets ?? []).map((b) =>
    typeof b === 'string' ? { texto: b, semantico: undefined as PdfSemantico | undefined } : b,
  );
  const alturaCard = 22 + msgLinhas.length * 4.5 + bullets.length * 5.5;

  y = pdfGarantirEspaco(doc, y, alturaCard + 4);
  const top = y;
  pdfSetFill(doc, PDF_COR.shadow);
  doc.roundedRect(PDF_PAGE.margemX + 0.7, top + 0.7, PDF_PAGE.larguraUtil, alturaCard, 2.5, 2.5, 'F');
  pdfSetFill(doc, cores.bg);
  doc.roundedRect(PDF_PAGE.margemX, top, PDF_PAGE.larguraUtil, alturaCard, 2.5, 2.5, 'F');
  pdfSetStroke(doc, cores.fg);
  doc.setLineWidth(0.5);
  doc.roundedRect(PDF_PAGE.margemX, top, PDF_PAGE.larguraUtil, alturaCard, 2.5, 2.5, 'S');

  let cy = top + 8;
  pdfIconeAssistente(doc, PDF_PAGE.margemX + PDF_PAGE.cardPad, cy, cores.fg);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  pdfSetText(doc, cores.fg);
  doc.text(opts.titulo, PDF_PAGE.margemX + PDF_PAGE.cardPad + 10, cy);

  cy += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  pdfSetText(doc, PDF_COR.text);
  doc.text(msgLinhas, PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);
  cy += msgLinhas.length * 4.5 + 2;

  doc.setFontSize(9);
  for (const item of bullets) {
    const corItem = item.semantico ? pdfSemanticoCor(item.semantico).fg : cores.fg;
    pdfSetText(doc, corItem);
    const linha = doc.splitTextToSize(
      `• ${item.texto}`,
      PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2,
    );
    doc.text(linha[0], PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);
    cy += 5.2;
  }

  return top + alturaCard + PDF_PAGE.cardGap;
}

export function pdfDesenharTabela(
  doc: jsPDF,
  y: number,
  colunas: PdfColuna[],
  linhas: Array<PdfCelula[] | PdfLinhaTabela>,
  opts?: { permitirQuebraLinha?: boolean },
): number {
  const permitirQuebra = opts?.permitirQuebraLinha === true;
  const x0 = PDF_PAGE.margemX + PDF_PAGE.cardPad;
  const rowH = 7;
  const headerH = 7;
  const larguraLinha = PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2 + 2;

  pdfSetFill(doc, PDF_COR.altRow);
  doc.rect(x0 - 1, y - 4.5, larguraLinha, headerH, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  pdfSetText(doc, PDF_COR.muted);
  for (const col of colunas) {
    doc.text(col.rotulo, col.x, y, { align: col.align ?? 'left' });
  }
  y += headerH - 1;

  linhas.forEach((linhaBruta, i) => {
    const linha: PdfLinhaTabela = Array.isArray(linhaBruta)
      ? { celulas: linhaBruta }
      : linhaBruta;
    if (permitirQuebra) {
      y = pdfGarantirEspaco(doc, y, rowH + 2);
    }
    const fundo = linha.fundo ?? (i % 2 === 1 ? PDF_COR.altRow : null);
    if (fundo) {
      pdfSetFill(doc, fundo);
      doc.rect(x0 - 1, y - 4.2, larguraLinha, rowH, 'F');
    }
    linha.celulas.forEach((cel, idx) => {
      const col = colunas[idx];
      doc.setFont('helvetica', cel.bold ? 'bold' : 'normal');
      doc.setFontSize(9);
      pdfSetText(doc, cel.cor ?? PDF_COR.text);
      const texto =
        col.width != null ? doc.splitTextToSize(cel.texto, col.width)[0] : cel.texto;
      doc.text(texto, col.x, y, { align: col.align ?? 'left' });
    });
    y += rowH;
  });

  return y + 1;
}

export function pdfBarraPercentual(
  doc: jsPDF,
  x: number,
  y: number,
  largura: number,
  pct: number,
): void {
  const h = 2.2;
  pdfSetFill(doc, PDF_COR.line);
  doc.roundedRect(x, y - 2, largura, h, 0.8, 0.8, 'F');
  const preenchido = (Math.max(0, Math.min(100, pct)) / 100) * largura;
  if (preenchido > 0.5) {
    pdfSetFill(doc, PDF_COR.primary);
    doc.roundedRect(x, y - 2, preenchido, h, 0.8, 0.8, 'F');
  }
}

/** Destaque grande para indicador + classificação semântica. */
export function pdfCardDestaqueIndicador(
  doc: jsPDF,
  y: number,
  opts: {
    titulo: string;
    valor: string;
    rotulo: string;
    mensagem?: string;
    semantico: PdfSemantico;
  },
): number {
  const cores = pdfSemanticoCor(opts.semantico);
  const msgLinhas = opts.mensagem
    ? doc.splitTextToSize(opts.mensagem, PDF_PAGE.larguraUtil - PDF_PAGE.cardPad * 2)
    : [];
  const altura = 28 + msgLinhas.length * 4.5;
  const top = pdfGarantirEspaco(doc, y, altura + 2);

  pdfSetFill(doc, PDF_COR.shadow);
  doc.roundedRect(PDF_PAGE.margemX + 0.7, top + 0.7, PDF_PAGE.larguraUtil, altura, 2.5, 2.5, 'F');
  pdfSetFill(doc, cores.bg);
  doc.roundedRect(PDF_PAGE.margemX, top, PDF_PAGE.larguraUtil, altura, 2.5, 2.5, 'F');
  pdfSetStroke(doc, cores.fg);
  doc.setLineWidth(0.5);
  doc.roundedRect(PDF_PAGE.margemX, top, PDF_PAGE.larguraUtil, altura, 2.5, 2.5, 'S');

  let cy = top + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  pdfSetText(doc, cores.fg);
  doc.text(opts.titulo, PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);

  cy += 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  pdfSetText(doc, PDF_COR.text);
  doc.text(opts.valor, PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  pdfSetText(doc, cores.fg);
  doc.text(opts.rotulo.toUpperCase(), PDF_PAGE.margemX + PDF_PAGE.larguraUtil - PDF_PAGE.cardPad, cy, {
    align: 'right',
  });

  if (msgLinhas.length > 0) {
    cy += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    pdfSetText(doc, PDF_COR.muted);
    doc.text(msgLinhas, PDF_PAGE.margemX + PDF_PAGE.cardPad, cy);
  }

  return top + altura + PDF_PAGE.cardGap;
}

/** Rodapé padrão: Emitido por CustoCerto · data/hora · Página X de Y */
export function pdfRodapes(doc: jsPDF, emissao: string): void {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    const y = 290;
    pdfSetFill(doc, PDF_COR.white);
    doc.rect(0, y - 7, PDF_PAGE.pageW, 20, 'F');
    pdfSetStroke(doc, PDF_COR.line);
    doc.setLineWidth(0.3);
    doc.line(PDF_PAGE.margemX, y - 5, PDF_PAGE.margemX + PDF_PAGE.larguraUtil, y - 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    pdfSetText(doc, PDF_COR.muted);
    doc.text('Emitido por ', PDF_PAGE.margemX, y);
    doc.setFont('helvetica', 'bold');
    pdfSetText(doc, PDF_COR.primary);
    const prefixW = doc.getTextWidth('Emitido por ');
    doc.text('CustoCerto', PDF_PAGE.margemX + prefixW, y);

    doc.setFont('helvetica', 'normal');
    pdfSetText(doc, PDF_COR.muted);
    doc.text(emissao, PDF_PAGE.margemX + PDF_PAGE.larguraUtil / 2, y, { align: 'center' });
    doc.text(`Página ${i} de ${total}`, PDF_PAGE.margemX + PDF_PAGE.larguraUtil, y, {
      align: 'right',
    });
  }
}
