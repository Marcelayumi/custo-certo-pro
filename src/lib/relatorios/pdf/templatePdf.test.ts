import { describe, expect, it } from 'vitest';
import {
  PDF_COR,
  PDF_PAGE,
  pdfSemanticoCor,
  criarDocumentoPdf,
} from './templatePdf';

describe('templatePdf', () => {
  it('expõe identidade visual e geometria padrão', () => {
    expect(PDF_PAGE.pageW).toBe(210);
    expect(PDF_PAGE.pageH).toBe(297);
    expect(PDF_COR.primary[0]).toBe(236);
    expect(pdfSemanticoCor('positive').fg).toEqual(PDF_COR.positive);
    expect(pdfSemanticoCor('critical').bg).toEqual(PDF_COR.criticalBg);
  });

  it('cria documento A4 em milímetros', () => {
    const doc = criarDocumentoPdf();
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(210, 1);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(297, 1);
  });
});
