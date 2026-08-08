import { describe, expect, it } from 'vitest';
import {
  classificarTipoInsumoImportacao,
  nomePareceIngredienteComMencaoEmbalagem,
} from '@/lib/importacao/insumos/classificarTipoInsumoImportacao';
import { avaliarDuvidaEmbalagem } from '@/lib/importacao/embalagens/detectarEmbalagensSugeridas';
import { materializarCatalogoParaImportacaoInsumos } from '@/lib/importacao/lote/analisarEstruturaWorkbook';
import type { CatalogoComPlanilha } from '@/lib/importacao/lote/analisarEstruturaWorkbook';
import { construirPreVisualizacaoInsumos } from '@/lib/importacao/validarInsumos';
import { CAMPOS_INSUMO } from '@/lib/importacao/tipos/insumos';

describe('classificarTipoInsumoImportacao — hierarquia', () => {
  it('Cenário 1: região ingredientes + Nutella (embalagem grande) → INGREDIENTE', () => {
    const r = classificarTipoInsumoImportacao({
      nome: 'Nutella (embalagem grande)',
      categoriaBruta: 'Recheios e Caldas',
      tipoRegiao: 'ingredientes',
      cabecalhoNome: 'Ingrediente',
    });
    expect(r.categoria).toBe('ingrediente');
    expect(r.origem).toBe('estrutura');
    expect(r.ambigua).toBe(false);
  });

  it('Cenário 2: Creme de leite caixa 200g em tabela de ingredientes → INGREDIENTE', () => {
    const r = classificarTipoInsumoImportacao({
      nome: 'Creme de leite caixa 200g',
      tipoRegiao: 'ingredientes',
    });
    expect(r.categoria).toBe('ingrediente');
  });

  it('Cenário 3: Açúcar saco 5kg em ingredientes → INGREDIENTE', () => {
    const r = classificarTipoInsumoImportacao({
      nome: 'Açúcar saco 5kg',
      cabecalhoNome: 'Ingrediente',
      cabecalhos: [
        'Ingrediente',
        'Categoria',
        'Unidade de Compra',
        'Qtd. da Embalagem',
        'Preço da Embalagem',
      ],
    });
    expect(r.categoria).toBe('ingrediente');
    expect(r.origem).toBe('estrutura');
  });

  it('Cenário 4: região embalagens + Caixa para bolo → EMBALAGEM', () => {
    const r = classificarTipoInsumoImportacao({
      nome: 'Caixa para bolo 25x25',
      tipoRegiao: 'embalagens',
    });
    expect(r.categoria).toBe('embalagem');
    expect(r.origem).toBe('estrutura');
  });

  it('Cenário 5: cabeçalho Item de Embalagem + Pote → EMBALAGEM', () => {
    const r = classificarTipoInsumoImportacao({
      nome: 'Pote de sobremesa 100ml',
      cabecalhoNome: 'Item de Embalagem',
      cabecalhos: ['Item de Embalagem', 'Qtd. por Pacote', 'Preço do Pacote'],
    });
    expect(r.categoria).toBe('embalagem');
  });

  it('Cenário 6: sem estrutura + Nutella pote → AMBÍGUO', () => {
    const r = classificarTipoInsumoImportacao({
      nome: 'Nutella pote 650g',
      categoriaBruta: '',
    });
    expect(r.ambigua).toBe(true);
    expect(r.categoria).toBe('ingrediente'); // default até confirmação
  });

  it('Cenário 6b: sem estrutura + nome genérico com sinal → AMBÍGUO', () => {
    const r = classificarTipoInsumoImportacao({
      nome: 'Item especial pote cristal',
      categoriaBruta: '',
    });
    expect(r.ambigua).toBe(true);
    expect(r.categoria).toBe('ingrediente'); // default seguro até confirmação
  });

  it('Cenário 7: palavra personalizada em região embalagem → EMBALAGEM', () => {
    const r = classificarTipoInsumoImportacao({
      nome: 'fita de cetim nº 6',
      tipoRegiao: 'embalagens',
      palavrasEmbalagem: ['fita de cetim'],
    });
    expect(r.categoria).toBe('embalagem');
    expect(r.origem).toBe('estrutura');
  });

  it('Cenário 8: palavra personalizada em região ingrediente → INGREDIENTE', () => {
    const r = classificarTipoInsumoImportacao({
      nome: 'Chocolate com fita decorativa',
      tipoRegiao: 'ingredientes',
      palavrasEmbalagem: ['fita'],
    });
    expect(r.categoria).toBe('ingrediente');
    expect(r.origem).toBe('estrutura');
  });
});

describe('regressão Nutella — não vira embalagem', () => {
  it('pré-visualização com coluna Ingrediente classifica Nutella como ingrediente', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Ingrediente: 'Nutella (embalagem grande)',
          Categoria: 'Recheios e Caldas',
          'Unidade de Compra': 'un',
          'Qtd. da Embalagem': '650',
          'Preço da Embalagem (R$)': 'R$ 42,00',
          'Unidade de Uso': 'g',
        },
        {
          Ingrediente: 'Farinha de Trigo',
          Categoria: 'Secos',
          'Unidade de Compra': 'kg',
          'Qtd. da Embalagem': '5',
          'Preço da Embalagem (R$)': '24,90',
          'Unidade de Uso': 'g',
        },
      ],
      mapeamento: {
        Ingrediente: CAMPOS_INSUMO.nome,
        Categoria: CAMPOS_INSUMO.categoria,
        'Unidade de Compra': CAMPOS_INSUMO.unidade,
        'Qtd. da Embalagem': CAMPOS_INSUMO.quantidade,
        'Preço da Embalagem (R$)': CAMPOS_INSUMO.preco,
        'Unidade de Uso': CAMPOS_INSUMO.unidade_uso,
      },
      existentes: [],
      tipoRegiao: 'ingredientes',
    });

    const nutella = linhas.find((l) => l.registro?.nome.includes('Nutella'));
    expect(nutella?.registro?.categoria).toBe('ingrediente');
    expect(nutella?.registro?.categoriaAmbigua).toBeFalsy();
  });

  it('materializar região ingredientes força tipo Ingrediente mesmo com Recheios no nome da coluna', () => {
    const cat: CatalogoComPlanilha = {
      nomeArquivo: 'teste.xlsx',
      nomeAba: 'Base',
      cabecalhos: [
        'Ingrediente',
        'Categoria',
        'Unidade de Compra',
        'Qtd. da Embalagem',
        'Preço da Embalagem (R$)',
        'Unidade de Uso',
      ],
      planilha: {
        nomeArquivo: 'teste.xlsx',
        cabecalhos: [
          'Ingrediente',
          'Categoria',
          'Unidade de Compra',
          'Qtd. da Embalagem',
          'Preço da Embalagem (R$)',
          'Unidade de Uso',
        ],
        linhas: [
          {
            Ingrediente: 'Nutella (embalagem grande)',
            Categoria: 'Recheios e Caldas',
            'Unidade de Compra': 'un',
            'Qtd. da Embalagem': '650',
            'Preço da Embalagem (R$)': '42',
            'Unidade de Uso': 'g',
          },
          {
            Ingrediente: 'Farinha de Trigo',
            Categoria: 'Secos',
            'Unidade de Compra': 'kg',
            'Qtd. da Embalagem': '5',
            'Preço da Embalagem (R$)': '24,90',
            'Unidade de Uso': 'g',
          },
        ],
        totalLinhasArquivo: 2,
      },
      tipo: 'ingredientes',
      confianca: 'alta',
      qtdLinhas: 2,
    };

    const planilha = materializarCatalogoParaImportacaoInsumos([cat]);
    expect(planilha).not.toBeNull();
    const nutella = planilha!.linhas.find((l) => l.Nome.includes('Nutella'));
    expect(nutella?.Categoria).toBe('Ingrediente');

    const preview = construirPreVisualizacaoInsumos({
      linhas: planilha!.linhas,
      mapeamento: {
        Nome: 'nome',
        Preço: 'preco',
        Quantidade: 'quantidade',
        Unidade: 'unidade',
        'Unidade de Uso': 'unidade_uso',
        Categoria: 'categoria',
      },
      existentes: [],
      tipoRegiao: 'ingredientes',
    });
    expect(preview.find((l) => l.registro?.nome.includes('Nutella'))?.registro?.categoria).toBe(
      'ingrediente',
    );
  });

  it('contagem 15 ingredientes / 6 embalagens no cenário da planilha', () => {
    const ingredientesNomes = [
      'Farinha de Trigo',
      'Açúcar Refinado',
      'Ovos',
      'Manteiga sem Sal',
      'Leite Integral',
      'Creme de Leite',
      'Leite Condensado',
      'Chocolate',
      'Nutella (embalagem grande)',
      'Cacau em Pó',
      'Fermento',
      'Sal',
      'Essência de Baunilha',
      'Amido de Milho',
      'Coco Ralado',
    ];
    const embalagensNomes = [
      'Caixa para Bolo 25x25',
      'Saco Celofane',
      'Potinho de Sobremesa 100ml',
      'Papel Celofane p/ Bem-Casado',
      'Fita de Cetim',
      'Forminha Nº5',
    ];

    const previewIng = construirPreVisualizacaoInsumos({
      linhas: ingredientesNomes.map((nome) => ({
        Ingrediente: nome,
        Categoria: 'Secos',
        'Unidade de Compra': 'g',
        'Qtd. da Embalagem': '1000',
        'Preço da Embalagem (R$)': '10',
        'Unidade de Uso': 'g',
      })),
      mapeamento: {
        Ingrediente: 'nome',
        Categoria: 'categoria',
        'Unidade de Compra': 'unidade',
        'Qtd. da Embalagem': 'quantidade',
        'Preço da Embalagem (R$)': 'preco',
        'Unidade de Uso': 'unidade_uso',
      },
      existentes: [],
      tipoRegiao: 'ingredientes',
    });

    const previewEmb = construirPreVisualizacaoInsumos({
      linhas: embalagensNomes.map((nome) => ({
        'Item de Embalagem': nome,
        'Unidade de Compra': 'un',
        'Qtd. por Pacote': '100',
        'Preço do Pacote': '20',
      })),
      mapeamento: {
        'Item de Embalagem': 'nome',
        'Unidade de Compra': 'unidade',
        'Qtd. por Pacote': 'quantidade',
        'Preço do Pacote': 'preco',
      },
      existentes: [],
      tipoRegiao: 'embalagens',
    });

    expect(previewIng).toHaveLength(15);
    expect(previewIng.every((l) => l.registro?.categoria === 'ingrediente')).toBe(true);
    expect(previewEmb).toHaveLength(6);
    expect(previewEmb.every((l) => l.registro?.categoria === 'embalagem')).toBe(true);
    expect(
      previewIng.find((l) => l.registro?.nome === 'Nutella (embalagem grande)')?.registro
        ?.categoria,
    ).toBe('ingrediente');
  });
});

describe('sugestão de embalagens — Nutella fica duvidosa', () => {
  it('Nutella (embalagem grande) é duvidosa para palavra embalagem', () => {
    const d = avaliarDuvidaEmbalagem('Nutella (embalagem grande)', 'embalagem');
    expect(d.duvidoso).toBe(true);
  });
});
