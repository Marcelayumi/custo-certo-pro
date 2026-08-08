import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  analisarEstruturaWorkbook,
  colunaPareceCalculada,
  materializarCatalogoParaImportacaoInsumos,
} from '@/lib/importacao/lote/analisarEstruturaWorkbook';
import { detectarRegioesTabelaNaMatriz } from '@/lib/importacao/lote/detectarRegioesTabela';
import {
  abaPareceCatalogoEmbalagens,
  abaPareceCatalogoInsumos,
  abaPareceTabelaFicha,
  planilhaDeAba,
} from '@/lib/importacao/lote/lerFontesImportacao';
import {
  construirFichasLote,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import { DEFINICAO_IMPORTACAO_INSUMOS } from '@/lib/importacao/tipos/insumos';
import { deveSugerirImportarIngredientesPrimeiro } from '@/lib/importacao/lote/statusIngredienteRevisao';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';

function workbookDeAbas(
  abas: Array<{ nome: string; linhas: (string | number)[][] }>,
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  for (const aba of abas) {
    const sheet = XLSX.utils.aoa_to_sheet(aba.linhas);
    XLSX.utils.book_append_sheet(wb, sheet, aba.nome);
  }
  return wb;
}

function itemDeAba(
  linhas: (string | number)[][],
  opts: { nomeAba: string; nomeArquivo?: string },
): ItemImportacao {
  const wb = workbookDeAbas([{ nome: opts.nomeAba, linhas }]);
  const planilha = planilhaDeAba(wb, opts.nomeAba, opts.nomeArquivo ?? 'teste.xlsx')!;
  return {
    id: `item-${opts.nomeAba}`,
    nomeArquivo: opts.nomeArquivo ?? 'teste.xlsx',
    nomeAba: opts.nomeAba,
    nomeProdutoSugerido: opts.nomeAba,
    origem: 'aba',
    planilha,
  };
}

describe('Cenário A — somente fichas técnicas', () => {
  it('mantém detecção de ficha e pode sugerir importar ingredientes', () => {
    const item = itemDeAba(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha Extra 1', 100, 'g'],
        ['Farinha Extra 2', 100, 'g'],
        ['Farinha Extra 3', 100, 'g'],
        ['Farinha Extra 4', 100, 'g'],
        ['Farinha Extra 5', 100, 'g'],
        ['Farinha Extra 6', 100, 'g'],
      ],
      { nomeAba: 'Bolo' },
    );
    expect(abaPareceTabelaFicha(item.planilha.cabecalhos)).toBe(true);
    expect(abaPareceCatalogoInsumos(item.planilha.cabecalhos)).toBe(false);

    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [],
    });
    const sug = deveSugerirImportarIngredientesPrimeiro({
      cards,
      insumosPorId: new Map(),
    });
    expect(sug.sugerir).toBe(true);

    const estrutura = analisarEstruturaWorkbook({ itensFicha: [item], catalogos: [] });
    expect(estrutura.somenteFichas).toBe(true);
    expect(estrutura.mistoConfirmavel).toBe(false);
  });
});

describe('Cenário B — base + fichas', () => {
  it('detecta base e permite processar ingredientes primeiro', () => {
    const catalogo = {
      nomeArquivo: 'precificacao.xlsx',
      nomeAba: 'Base de Ingredientes',
      cabecalhos: [
        'Ingrediente',
        'Unidade de Compra',
        'Qtd. da Embalagem',
        'Preço da Embalagem',
      ],
      planilha: {
        nomeArquivo: 'precificacao.xlsx',
        cabecalhos: [
          'Ingrediente',
          'Unidade de Compra',
          'Qtd. da Embalagem',
          'Preço da Embalagem',
        ],
        linhas: [
          {
            Ingrediente: 'Farinha de Trigo',
            'Unidade de Compra': 'kg',
            'Qtd. da Embalagem': '5',
            'Preço da Embalagem': '24,90',
          },
          {
            Ingrediente: 'Açúcar Refinado',
            'Unidade de Compra': 'kg',
            'Qtd. da Embalagem': '5',
            'Preço da Embalagem': '21,50',
          },
        ],
        totalLinhasArquivo: 2,
      },
    };
    const ficha = itemDeAba(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha de Trigo', 300, 'g'],
        ['Açúcar Refinado', 200, 'g'],
      ],
      { nomeAba: 'Bolo Red Velvet' },
    );

    expect(abaPareceCatalogoInsumos(catalogo.cabecalhos)).toBe(true);
    const estrutura = analisarEstruturaWorkbook({
      itensFicha: [ficha],
      catalogos: [catalogo],
    });
    expect(estrutura.mistoConfirmavel).toBe(true);
    expect(estrutura.contagens.fichas).toBe(1);
    expect(estrutura.contagens.ingredientes).toBeGreaterThanOrEqual(2);

    const materializada = materializarCatalogoParaImportacaoInsumos(estrutura.catalogos);
    expect(materializada).not.toBeNull();
    expect(materializada!.linhas[0]!.Nome).toBe('Farinha de Trigo');
    expect(materializada!.linhas[0]!.Preço).toBe('24,90');
    expect(materializada!.linhas[0]!.Quantidade).toBe('5');
  });
});

describe('Cenário C — duas tabelas na mesma aba', () => {
  it('identifica regiões de ingredientes e embalagens', () => {
    const matriz = [
      ['Base de Ingredientes'],
      ['Ingrediente', 'Unidade de Compra', 'Qtd. da Embalagem', 'Preço da Embalagem'],
      ['Farinha de Trigo', 'kg', 5, '24,90'],
      ['Açúcar Refinado', 'kg', 5, '21,50'],
      ['Ovos', 'dúzia', 12, '14,90'],
      [],
      ['Itens de Embalagem'],
      ['Item de Embalagem', 'Unidade de Compra', 'Qtd. por Pacote', 'Preço do Pacote', 'Custo por Unidade'],
      ['Forminha de Cupcake nº4', 'pacote', 100, '12,00', '0,12'],
      ['Caixa para Bolo 25x25', 'un', 1, '4,20', '4,20'],
      ['Saco Celofane', 'pacote', 50, '9,00', '0,18'],
    ];

    const regioes = detectarRegioesTabelaNaMatriz(matriz);
    expect(regioes.length).toBeGreaterThanOrEqual(2);

    const tipos = regioes.map((r) => ({
      insumos: abaPareceCatalogoInsumos(r.cabecalhos),
      embalagens: abaPareceCatalogoEmbalagens(r.cabecalhos),
    }));
    expect(tipos.some((t) => t.insumos)).toBe(true);
    expect(tipos.some((t) => t.embalagens)).toBe(true);
  });
});

describe('Cenário D — matching reutiliza ingredientes da base', () => {
  it('não marca como ausente quando o cadastro já existe', () => {
    const item = itemDeAba(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha de Trigo', 300, 'g'],
        ['Açúcar Refinado', 200, 'g'],
      ],
      { nomeAba: 'Brownie' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Brownie' }],
      insumos: [
        { id: 'i1', nome: 'Farinha de Trigo' },
        { id: 'i2', nome: 'Açúcar Refinado' },
      ],
    });
    expect(cards[0]!.pendencias.filter((p) => p.tipo === 'insumo-inexistente')).toHaveLength(0);
  });
});

describe('Cenário E — receita ≠ embalagem', () => {
  it('cadastro usa 5000g da base; ficha mantém 300g', () => {
    const catalogo = {
      nomeArquivo: 'x.xlsx',
      nomeAba: 'Base',
      cabecalhos: ['Ingrediente', 'Qtd. da Embalagem', 'Preço da Embalagem', 'Unidade de Compra'],
      planilha: {
        nomeArquivo: 'x.xlsx',
        cabecalhos: ['Ingrediente', 'Qtd. da Embalagem', 'Preço da Embalagem', 'Unidade de Compra'],
        linhas: [
          {
            Ingrediente: 'Farinha de Trigo',
            'Qtd. da Embalagem': '5000',
            'Preço da Embalagem': '24,90',
            'Unidade de Compra': 'g',
          },
        ],
        totalLinhasArquivo: 1,
      },
    };
    const estrutura = analisarEstruturaWorkbook({
      itensFicha: [],
      catalogos: [catalogo],
    });
    const mat = materializarCatalogoParaImportacaoInsumos(estrutura.catalogos)!;
    expect(mat.linhas[0]!.Quantidade).toBe('5000');
    expect(mat.linhas[0]!.Preço).toBe('24,90');

    const ficha = itemDeAba(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha de Trigo', 300, 'g'],
      ],
      { nomeAba: 'Bolo' },
    );
    expect(ficha.planilha.linhas[0]!['Quantidade']).toBe('300');
  });
});

describe('Cenário F — ingrediente só na ficha', () => {
  it('continua como não encontrado para modal/vínculo', () => {
    const item = itemDeAba(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Essência Rara', 5, 'ml'],
      ],
      { nomeAba: 'Cupcake' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Cupcake' }],
      insumos: [],
    });
    expect(cards[0]!.pendencias.some((p) => p.tipo === 'insumo-inexistente')).toBe(true);
  });
});

describe('Cenário G — tabela ambígua', () => {
  it('não classifica silenciosamente com confiança alta', () => {
    const catalogo = {
      nomeArquivo: 'x.xlsx',
      nomeAba: 'Geral',
      cabecalhos: ['Nome', 'Observação', 'Código'],
      planilha: {
        nomeArquivo: 'x.xlsx',
        cabecalhos: ['Nome', 'Observação', 'Código'],
        linhas: [
          { Nome: 'Algo', Observação: 'x', Código: '1' },
          { Nome: 'Outro', Observação: 'y', Código: '2' },
        ],
        totalLinhasArquivo: 2,
      },
    };
    // Sem preço → não entra como catálogo rico; se forçado, fica ambíguo/baixa
    expect(abaPareceCatalogoInsumos(catalogo.cabecalhos)).toBe(false);
    const estrutura = analisarEstruturaWorkbook({
      itensFicha: [
        itemDeAba(
          [
            ['Ingrediente', 'Quantidade', 'Unidade'],
            ['Farinha', 100, 'g'],
          ],
          { nomeAba: 'Bolo' },
        ),
      ],
      catalogos: [catalogo],
    });
    // Sem planilha de catálogo válida enriquecida (sem preço), mistoConfirmavel false
    expect(estrutura.mistoConfirmavel).toBe(false);
  });

  it('candidato com nome+preço incompleto pede confirmação (ambíguo)', () => {
    const catalogo = {
      nomeArquivo: 'x.xlsx',
      nomeAba: 'Compras',
      cabecalhos: ['Nome', 'Preço pago'],
      planilha: {
        nomeArquivo: 'x.xlsx',
        cabecalhos: ['Nome', 'Preço pago'],
        linhas: [
          { Nome: 'Farinha', 'Preço pago': '10' },
          { Nome: 'Açúcar', 'Preço pago': '8' },
        ],
        totalLinhasArquivo: 2,
      },
    };
    expect(abaPareceCatalogoInsumos(catalogo.cabecalhos)).toBe(false);
    const estrutura = analisarEstruturaWorkbook({
      itensFicha: [
        itemDeAba(
          [
            ['Ingrediente', 'Quantidade', 'Unidade'],
            ['Farinha', 100, 'g'],
          ],
          { nomeAba: 'Bolo' },
        ),
      ],
      catalogos: [catalogo],
    });
    expect(estrutura.mistoAmbiguo).toBe(true);
    expect(estrutura.mistoConfirmavel).toBe(false);
  });
});

describe('Cenário H — colunas calculadas', () => {
  it('não usa custo por unidade como preço primário', () => {
    expect(colunaPareceCalculada('Custo por Unidade')).toBe(true);
    expect(colunaPareceCalculada('Preço da Embalagem')).toBe(false);

    const catalogo = {
      nomeArquivo: 'x.xlsx',
      nomeAba: 'Emb',
      cabecalhos: [
        'Item de Embalagem',
        'Qtd. por Pacote',
        'Preço do Pacote',
        'Custo por Unidade',
      ],
      planilha: {
        nomeArquivo: 'x.xlsx',
        cabecalhos: [
          'Item de Embalagem',
          'Qtd. por Pacote',
          'Preço do Pacote',
          'Custo por Unidade',
        ],
        linhas: [
          {
            'Item de Embalagem': 'Forminha',
            'Qtd. por Pacote': '100',
            'Preço do Pacote': '12,00',
            'Custo por Unidade': '0,12',
          },
        ],
        totalLinhasArquivo: 1,
      },
    };
    expect(abaPareceCatalogoEmbalagens(catalogo.cabecalhos)).toBe(true);
    const estrutura = analisarEstruturaWorkbook({
      itensFicha: [],
      catalogos: [catalogo],
    });
    const mat = materializarCatalogoParaImportacaoInsumos(estrutura.catalogos)!;
    expect(mat.linhas[0]!.Preço).toBe('12,00');
    expect(mat.linhas[0]!.Preço).not.toBe('0,12');
    expect(mat.linhas[0]!.Quantidade).toBe('100');
  });

  it('mapeamento de insumos prioriza preço da embalagem', () => {
    const sug = sugerirMapeamentoColunas(
      ['Ingrediente', 'Qtd. da Embalagem', 'Preço da Embalagem', 'Custo por Unidade', 'Unidade de Compra'],
      DEFINICAO_IMPORTACAO_INSUMOS,
    );
    expect(sug.mapeamento['Preço da Embalagem']).toBe('preco');
    expect(sug.mapeamento['Custo por Unidade']).not.toBe('preco');
  });
});
