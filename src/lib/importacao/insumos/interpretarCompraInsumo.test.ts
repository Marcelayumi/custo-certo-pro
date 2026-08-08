import { describe, expect, it } from 'vitest';
import {
  aplicarCorrecaoManualCompra,
  aplicarOpcaoInterpretacaoCompra,
  interpretarCompraInsumo,
} from '@/lib/importacao/insumos/interpretarCompraInsumo';
import { sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import { parseNumeroBr } from '@/lib/importacao/texto';
import {
  DEFINICAO_IMPORTACAO_INSUMOS,
  CAMPOS_INSUMO,
} from '@/lib/importacao/tipos/insumos';
import {
  aplicarRegistroCorrigidoInsumo,
  construirPreVisualizacaoInsumos,
  linhaPodeImportar,
  paraInsumoInput,
} from '@/lib/importacao/validarInsumos';

describe('parse monetário (preço de compra)', () => {
  it('1. R$ 24,90', () => {
    expect(parseNumeroBr('R$ 24,90')).toBe(24.9);
  });
  it('2. 24,90', () => {
    expect(parseNumeroBr('24,90')).toBe(24.9);
  });
  it('3. 24.90', () => {
    expect(parseNumeroBr('24.90')).toBe(24.9);
  });
  it('4. valor numérico Excel 24.9', () => {
    expect(parseNumeroBr('24.9')).toBe(24.9);
  });
  it('10. preço vazio', () => {
    expect(parseNumeroBr('')).toBeNull();
  });
  it('11. preço textual inválido', () => {
    expect(parseNumeroBr('abc')).toBeNull();
  });
});

describe('interpretarCompraInsumo — quantidade/unidade', () => {
  it('5. 5000 + kg + uso g → sugestão 5 kg', () => {
    const r = interpretarCompraInsumo({
      precoBruto: 'R$ 24,90',
      quantidadeBruta: '5000',
      unidadeCompraBruta: 'kg',
      unidadeUsoBruta: 'g',
    });
    expect(r.estado).toBe('sugestao');
    expect(r.preco).toBe(24.9);
    expect(r.sugestao?.quantidade).toBe(5);
    expect(r.sugestao?.unidade).toBe('kg');
    expect(r.quantidade).toBeNull();
  });

  it('6. 1000 + kg + uso g → sugestão 1 kg', () => {
    const r = interpretarCompraInsumo({
      precoBruto: '21,50',
      quantidadeBruta: '1000',
      unidadeCompraBruta: 'kg',
      unidadeUsoBruta: 'g',
    });
    expect(r.estado).toBe('sugestao');
    expect(r.sugestao?.quantidade).toBe(1);
    expect(r.sugestao?.unidade).toBe('kg');
  });

  it('7. 1000 + g + uso g → ok 1000 g', () => {
    const r = interpretarCompraInsumo({
      precoBruto: '10',
      quantidadeBruta: '1000',
      unidadeCompraBruta: 'g',
      unidadeUsoBruta: 'g',
    });
    expect(r.estado).toBe('ok');
    expect(r.quantidade).toBe(1000);
    expect(r.unidade).toBe('g');
  });

  it('8. 1 + kg + uso g → ok 1 kg', () => {
    const r = interpretarCompraInsumo({
      precoBruto: '24,90',
      quantidadeBruta: '1',
      unidadeCompraBruta: 'kg',
      unidadeUsoBruta: 'g',
    });
    expect(r.estado).toBe('ok');
    expect(r.quantidade).toBe(1);
    expect(r.unidade).toBe('kg');
  });

  it('9. 12 + dúzia + uso un → 12 un', () => {
    const r = interpretarCompraInsumo({
      precoBruto: 'R$ 14,90',
      quantidadeBruta: '12',
      unidadeCompraBruta: 'dúzia',
      unidadeUsoBruta: 'un',
    });
    expect(r.estado).toBe('ok');
    expect(r.quantidade).toBe(12);
    expect(r.unidade).toBe('unidade');
    expect(r.preco).toBe(14.9);
  });

  it('12. quantidade vazia', () => {
    const r = interpretarCompraInsumo({
      precoBruto: '10',
      quantidadeBruta: '',
      unidadeCompraBruta: 'kg',
    });
    expect(r.estado).toBe('invalida');
    expect(r.mensagem.toLowerCase()).toMatch(/quantidade/);
  });

  it('13. quantidade textual inválida', () => {
    const r = interpretarCompraInsumo({
      precoBruto: '10',
      quantidadeBruta: 'muito',
      unidadeCompraBruta: 'kg',
    });
    expect(r.estado).toBe('invalida');
  });

  it('14. unidade desconhecida', () => {
    const r = interpretarCompraInsumo({
      precoBruto: '10',
      quantidadeBruta: '1',
      unidadeCompraBruta: 'saca',
    });
    expect(r.estado).toBe('invalida');
    expect(r.mensagem.toLowerCase()).toMatch(/unidade/);
  });
});

describe('mapeamento — preço da embalagem vs custo unitário', () => {
  it('mapeia Preço da Embalagem (R$) e Unidade de Uso sem empate', () => {
    const sug = sugerirMapeamentoColunas(
      [
        'Ingrediente',
        'Categoria',
        'Unidade de Compra',
        'Qtd. da Embalagem',
        'Preço da Embalagem (R$)',
        'Unidade de Uso',
        'Custo por Unidade',
      ],
      DEFINICAO_IMPORTACAO_INSUMOS,
    );
    const valores = Object.values(sug.mapeamento);
    expect(valores).toContain(CAMPOS_INSUMO.preco);
    expect(valores).toContain(CAMPOS_INSUMO.unidade);
    expect(valores).toContain(CAMPOS_INSUMO.unidade_uso);
    expect(valores).toContain(CAMPOS_INSUMO.quantidade);
    expect(sug.mapeamento['Custo por Unidade']).toBeNull();
    expect(sug.mapeamento['Preço da Embalagem (R$)']).toBe(CAMPOS_INSUMO.preco);
    expect(sug.mapeamento['Unidade de Compra']).toBe(CAMPOS_INSUMO.unidade);
    expect(sug.mapeamento['Unidade de Uso']).toBe(CAMPOS_INSUMO.unidade_uso);
  });
});

describe('pré-visualização e correção', () => {
  const mapeamentoRealista = {
    Ingrediente: 'nome',
    Categoria: 'categoria',
    'Unidade de Compra': 'unidade',
    'Qtd. da Embalagem': 'quantidade',
    'Preço da Embalagem (R$)': 'preco',
    'Unidade de Uso': 'unidade_uso',
    'Custo por Unidade': null,
  };

  it('não importa 5000 kg silenciosamente; preço preservado; pendência editável', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Ingrediente: 'Farinha de Trigo',
          Categoria: 'Secos',
          'Unidade de Compra': 'kg',
          'Qtd. da Embalagem': '5000',
          'Preço da Embalagem (R$)': 'R$ 24,90',
          'Unidade de Uso': 'g',
          'Custo por Unidade': 'R$ 0,00',
        },
      ],
      mapeamento: mapeamentoRealista,
      existentes: [],
    });
    expect(linhas).toHaveLength(1);
    const l = linhas[0]!;
    expect(l.registro?.preco).toBe(24.9);
    expect(l.registro?.interpretacao?.estado).toBe('sugestao');
    expect(linhaPodeImportar(l)).toBe(false);
    expect(l.valoresOriginais['Preço da Embalagem (R$)']).toBe('R$ 24,90');
  });

  it('15. correção manual', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Ingrediente: 'Farinha de Trigo',
          'Unidade de Compra': 'kg',
          'Qtd. da Embalagem': '5000',
          'Preço da Embalagem (R$)': 'R$ 24,90',
          'Unidade de Uso': 'g',
        },
      ],
      mapeamento: mapeamentoRealista,
      existentes: [],
    });
    const corrigida = aplicarRegistroCorrigidoInsumo(linhas[0]!, {
      preco: 24.9,
      quantidade: 5,
      unidade: 'kg',
    });
    expect(corrigida.status).toBe('ok');
    expect(corrigida.registro?.quantidade).toBe(5);
    expect(linhaPodeImportar(corrigida)).toBe(true);
  });

  it('16. edição de correção já realizada', () => {
    const base = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Ingrediente: 'Açúcar',
          'Unidade de Compra': 'kg',
          'Qtd. da Embalagem': '1',
          'Preço da Embalagem (R$)': '21,50',
          'Unidade de Uso': 'g',
        },
      ],
      mapeamento: mapeamentoRealista,
      existentes: [],
    })[0]!;
    const uma = aplicarRegistroCorrigidoInsumo(base, {
      preco: 21.5,
      quantidade: 1,
      unidade: 'kg',
    });
    const duas = aplicarRegistroCorrigidoInsumo(uma, {
      preco: 21.5,
      quantidade: 5,
      unidade: 'kg',
    });
    expect(duas.registro?.quantidade).toBe(5);
    expect(duas.registro?.interpretacao?.estado).toBe('ok');
  });

  it('17. linha original preservada', () => {
    const l = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Ingrediente: 'Farinha de Trigo',
          Categoria: 'Secos',
          'Unidade de Compra': 'kg',
          'Qtd. da Embalagem': '5000',
          'Preço da Embalagem (R$)': 'R$ 24,90',
          'Unidade de Uso': 'g',
        },
      ],
      mapeamento: mapeamentoRealista,
      existentes: [],
    })[0]!;
    expect(l.valoresOriginais).toMatchObject({
      Ingrediente: 'Farinha de Trigo',
      Categoria: 'Secos',
      'Unidade de Compra': 'kg',
      'Qtd. da Embalagem': '5000',
      'Preço da Embalagem (R$)': 'R$ 24,90',
      'Unidade de Uso': 'g',
    });
  });

  it('18. item inválido não é criado com preço zero', () => {
    const l = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Ingrediente: 'Item Ruim',
          'Unidade de Compra': 'kg',
          'Qtd. da Embalagem': '1',
          'Preço da Embalagem (R$)': 'xyz',
          'Unidade de Uso': 'g',
        },
      ],
      mapeamento: mapeamentoRealista,
      existentes: [],
    })[0]!;
    expect(linhaPodeImportar(l)).toBe(false);
    expect(l.registro?.preco).toBe(0);
    expect(() => {
      if (linhaPodeImportar(l)) paraInsumoInput(l.registro!);
    }).not.toThrow();
  });

  it('19. mistura de válidos e inválidos', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Ingrediente: 'Leite Condensado',
          'Unidade de Compra': 'g',
          'Qtd. da Embalagem': '395',
          'Preço da Embalagem (R$)': '8,50',
          'Unidade de Uso': 'g',
        },
        {
          Ingrediente: 'Farinha de Trigo',
          'Unidade de Compra': 'kg',
          'Qtd. da Embalagem': '5000',
          'Preço da Embalagem (R$)': 'R$ 24,90',
          'Unidade de Uso': 'g',
        },
      ],
      mapeamento: mapeamentoRealista,
      existentes: [],
    });
    expect(linhas).toHaveLength(2);
    expect(linhaPodeImportar(linhas[0]!)).toBe(true);
    expect(linhaPodeImportar(linhas[1]!)).toBe(false);
  });

  it('confirma sugestão 5 kg via opção', () => {
    const interp = interpretarCompraInsumo({
      precoBruto: '24,90',
      quantidadeBruta: '5000',
      unidadeCompraBruta: 'kg',
      unidadeUsoBruta: 'g',
    });
    const ok = aplicarOpcaoInterpretacaoCompra(interp, interp.sugestao!);
    expect(ok.estado).toBe('ok');
    expect(ok.quantidade).toBe(5);
    expect(ok.unidade).toBe('kg');
  });

  it('correção manual rejeita preço zero', () => {
    const interp = interpretarCompraInsumo({
      precoBruto: '',
      quantidadeBruta: '1',
      unidadeCompraBruta: 'kg',
    });
    const r = aplicarCorrecaoManualCompra({
      interpretacao: interp,
      preco: 0,
      quantidade: 1,
      unidade: 'kg',
    });
    expect(r.estado).toBe('invalida');
  });
});

describe('20. regressão — planilha modelo homologada', () => {
  it('linhas clássicas Nome/Preço/Quantidade/Unidade seguem ok', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Farinha de Trigo',
          Preço: '24,90',
          Quantidade: '5',
          Unidade: 'kg',
          Categoria: 'Ingrediente',
        },
        {
          Nome: 'Embalagem G100',
          Preço: '1,20',
          Quantidade: '100',
          Unidade: 'un',
          Categoria: 'Embalagem',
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
    expect(linhas.every((l) => l.status === 'ok')).toBe(true);
    expect(linhas[0]?.registro?.quantidade).toBe(5);
    expect(linhas[0]?.registro?.unidade).toBe('kg');
    expect(linhas[1]?.registro?.unidade).toBe('unidade');
  });
});
