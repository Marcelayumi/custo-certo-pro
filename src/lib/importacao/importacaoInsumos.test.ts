import { describe, expect, it } from 'vitest';
import { sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import { parseNumeroBr, normalizarTexto } from '@/lib/importacao/texto';
import { DEFINICAO_IMPORTACAO_INSUMOS, parseUnidadeImportacao } from '@/lib/importacao/tipos/insumos';
import { construirPreVisualizacaoInsumos } from '@/lib/importacao/validarInsumos';
import { validarArquivoImportacao } from '@/lib/importacao/lerPlanilha';

describe('importacao — texto e unidades', () => {
  it('parseia números no formato brasileiro', () => {
    expect(parseNumeroBr('24,90')).toBe(24.9);
    expect(parseNumeroBr('R$ 1.234,56')).toBe(1234.56);
    expect(parseNumeroBr('10')).toBe(10);
    expect(parseNumeroBr('')).toBeNull();
  });

  it('normaliza nomes para detectar duplicados', () => {
    expect(normalizarTexto('Farinha de Trigo')).toBe(normalizarTexto('farinha de trigo'));
    expect(normalizarTexto('Açúcar')).toBe(normalizarTexto('Acucar'));
  });

  it('reconhece unidades comuns', () => {
    expect(parseUnidadeImportacao('kg')).toBe('kg');
    expect(parseUnidadeImportacao('Gramas')).toBe('g');
    expect(parseUnidadeImportacao('litros')).toBe('L');
    expect(parseUnidadeImportacao('un')).toBe('unidade');
    expect(parseUnidadeImportacao('xyz')).toBeNull();
  });
});

describe('importacao — mapeamento', () => {
  it('sugere mapeamento a partir de cabeçalhos sinônimos', () => {
    const sugestao = sugerirMapeamentoColunas(
      ['Ingrediente', 'Valor Pago', 'Peso', 'Unidade', 'Tipo'],
      DEFINICAO_IMPORTACAO_INSUMOS,
    );

    expect(Object.values(sugestao.mapeamento)).toEqual(
      expect.arrayContaining(['nome', 'preco', 'quantidade', 'unidade', 'categoria']),
    );
  });
});

describe('importacao — validação de insumos', () => {
  it('marca linha válida como ok', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Farinha',
          Preço: '10,00',
          Quantidade: '1',
          Unidade: 'kg',
          Categoria: 'Ingrediente',
        },
      ],
      mapeamento: {
        Nome: 'nome',
        Preço: 'preco',
        Quantidade: 'quantidade',
        Unidade: 'unidade',
        Categoria: 'categoria',
      },
      existentes: [],
    });

    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.status).toBe('ok');
    expect(linhas[0]?.registro?.nome).toBe('Farinha');
  });

  it('detecta duplicado sem salvar', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Farinha',
          Preço: '10',
          Quantidade: '1',
          Unidade: 'kg',
        },
      ],
      mapeamento: {
        Nome: 'nome',
        Preço: 'preco',
        Quantidade: 'quantidade',
        Unidade: 'unidade',
      },
      existentes: [{ id: '1', nome: 'Farinha', categoria: 'ingrediente' }],
    });

    expect(linhas[0]?.status).toBe('duplicado');
    expect(linhas[0]?.duplicadoIdExistente).toBe('1');
  });

  it('ignora linhas totalmente vazias', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        { Nome: '', Preço: '', Quantidade: '', Unidade: '' },
        {
          Nome: 'Açúcar',
          Preço: '5',
          Quantidade: '1',
          Unidade: 'kg',
        },
      ],
      mapeamento: {
        Nome: 'nome',
        Preço: 'preco',
        Quantidade: 'quantidade',
        Unidade: 'unidade',
      },
      existentes: [],
    });

    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.registro?.nome).toBe('Açúcar');
  });

  it('rejeita preço zero', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Item',
          Preço: '0',
          Quantidade: '1',
          Unidade: 'g',
        },
      ],
      mapeamento: {
        Nome: 'nome',
        Preço: 'preco',
        Quantidade: 'quantidade',
        Unidade: 'unidade',
      },
      existentes: [],
    });

    expect(linhas[0]?.status).toBe('valor-invalido');
  });
});

describe('importacao — arquivo', () => {
  it('rejeita extensão inválida', () => {
    const arquivo = new File(['x'], 'dados.pdf', { type: 'application/pdf' });
    const erro = validarArquivoImportacao(arquivo);
    expect(erro?.codigo).toBe('tipo-invalido');
  });
});
