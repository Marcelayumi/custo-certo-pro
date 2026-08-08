import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  diagnosticarClassificacaoAba,
  formatarDiagnosticoClassificacaoAba,
} from '@/lib/importacao/lote/diagnosticarClassificacaoAba';
import {
  abaPareceCandidatoCatalogoAmbiguo,
  abaPareceTabelaFicha,
  extrairItensDeWorkbook,
  planilhaDeMatriz,
} from '@/lib/importacao/lote/lerFontesImportacao';

/**
 * Investigação: por que "Bolo de Brigadeiro" vira candidato ambíguo.
 * Não corrige — só documenta a cadeia e reproduz hipóteses com cabeçalhos reais possíveis.
 */
describe('diagnóstico: Bolo de Brigadeiro → candidato ambíguo', () => {
  it('cadeia: ambiguo só ocorre se abaPareceTabelaFicha já falhou', () => {
    // Premissa do log de homologação
    const casosQueDevemSerFicha = [
      ['Ingrediente', 'Quantidade Utilizada', 'Unidade', 'Custo Unitário', 'Custo Total'],
      ['Ingrediente', 'Quantidade', 'Unidade'],
      ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],
    ];
    for (const cab of casosQueDevemSerFicha) {
      expect(abaPareceTabelaFicha(cab), cab.join('|')).toBe(true);
      expect(abaPareceCandidatoCatalogoAmbiguo(cab), cab.join('|')).toBe(false);
    }
  });

  it('hipótese A: Ingrediente + Preço sem quantidade/unidade → AMBÍGUO', () => {
    const cab = ['Ingrediente', 'Preço'];
    const d = diagnosticarClassificacaoAba(cab);
    expect(d.flags.tabelaFicha).toBe(false);
    expect(d.flags.candidatoAmbiguo).toBe(true);
    expect(d.resultado).toBe('candidato-ambiguo');
    // Critério que falha para ficha: quantidade|unidade
    const cQtdUnd = d.criterios.find((c) => c.id === 'sinal-quantidade-ou-unidade');
    expect(cQtdUnd?.passou).toBe(false);
    // Critério que fecha ambíguo: preço solto
    const cPreco = d.criterios.find((c) => c.id === 'preco-ambiguo');
    expect(cPreco?.passou).toBe(true);
    // eslint-disable-next-line no-console
    console.log(formatarDiagnosticoClassificacaoAba('Bolo de Brigadeiro (hipótese A)', d));
  });

  it('hipótese B: Item + Valor (sem qtd/und) → AMBÍGUO — "Item" não conta como ficha', () => {
    const cab = ['Item', 'Valor'];
    const d = diagnosticarClassificacaoAba(cab);
    expect(d.flags.tabelaFicha).toBe(false);
    expect(d.flags.candidatoAmbiguo).toBe(true);
    const cIng = d.criterios.find((c) => c.id === 'sinal-ingrediente-ou-produto');
    expect(cIng?.passou).toBe(false); // "Item" ≠ sinônimo de ficha
    // eslint-disable-next-line no-console
    console.log(formatarDiagnosticoClassificacaoAba('Bolo de Brigadeiro (hipótese B)', d));
  });

  it('hipótese C: Nome + Preço sugerido → AMBÍGUO', () => {
    const cab = ['Nome', 'Preço sugerido'];
    const d = diagnosticarClassificacaoAba(cab);
    expect(d.resultado).toBe('candidato-ambiguo');
    // eslint-disable-next-line no-console
    console.log(formatarDiagnosticoClassificacaoAba('Bolo de Brigadeiro (hipótese C)', d));
  });

  it('hipótese D: cabeçalho inicial errado (bloco preço) enquanto ingredientes existem abaixo', () => {
    // Se detectarIndiceCabecalho pegasse o bloco de preço como "tabela"
    const matriz = [
      ['BOLO DE BRIGADEIRO'],
      ['Rendimento da Receita', '20 unidades'],
      ['Preço sugerido', '3,17'], // NÃO deve vencer o cabeçalho de ingredientes
      [],
      ['Ingrediente', 'Quantidade Utilizada', 'Unidade', 'Custo Unitário', 'Custo Total'],
      ['Leite Condensado', 2, 'un', 3.5, 7],
      ['Chocolate', 200, 'g', 0.05, 10],
    ];
    const p = planilhaDeMatriz(matriz, 'modelo.xlsx');
    expect(p).not.toBeNull();
    const d = diagnosticarClassificacaoAba(p!.cabecalhos);
    // eslint-disable-next-line no-console
    console.log(
      formatarDiagnosticoClassificacaoAba('Bolo de Brigadeiro (matriz com preço acima)', d),
    );
    // Com detector atual, ingredientes devem ganhar
    expect(d.flags.tabelaFicha).toBe(true);
    expect(d.flags.candidatoAmbiguo).toBe(false);
  });

  it('hipótese F: "Ingredientes" (plural) agora é ficha — alinhado ao detector', () => {
    const cabCanonicoPlural = [
      'Ingredientes',
      'Quantidade Utilizada',
      'Unidade',
      'Custo Unitário',
      'Custo Total',
    ];
    expect(abaPareceTabelaFicha(cabCanonicoPlural)).toBe(true);
    expect(abaPareceCandidatoCatalogoAmbiguo(cabCanonicoPlural)).toBe(false);

    const cabComPreco = ['Ingredientes', 'Quantidade', 'Preço'];
    const d = diagnosticarClassificacaoAba(cabComPreco);
    expect(d.flags.tabelaFicha).toBe(true);
    expect(d.flags.candidatoAmbiguo).toBe(false);
    expect(d.resultado).toBe('ficha');
  });

  it('hipótese G: singular "Ingrediente" + mesmos demais campos → FICHA', () => {
    const cab = ['Ingrediente', 'Quantidade', 'Preço'];
    expect(abaPareceTabelaFicha(cab)).toBe(true);
    expect(abaPareceCandidatoCatalogoAmbiguo(cab)).toBe(false);
  });

  it('ambíguos reais permanecem ambíguos (Item|Valor, Nome|Preço)', () => {
    expect(abaPareceCandidatoCatalogoAmbiguo(['Item', 'Valor'])).toBe(true);
    expect(abaPareceCandidatoCatalogoAmbiguo(['Nome', 'Preço'])).toBe(true);
    expect(abaPareceTabelaFicha(['Item', 'Valor'])).toBe(false);
    expect(abaPareceTabelaFicha(['Nome', 'Preço'])).toBe(false);
  });
});
