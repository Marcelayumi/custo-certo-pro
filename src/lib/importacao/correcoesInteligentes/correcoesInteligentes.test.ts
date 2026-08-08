import { describe, expect, it } from 'vitest';
import {
  analisarCorrecoesFichas,
  analisarCorrecoesInsumos,
  aplicarCorrecoesNaPlanilha,
  agruparPendenciasPorReceita,
  escolherUnidadeCorrecao,
  parseNumeroPorExtenso,
  parseQuantidadeFlexivel,
  separarQuantidadeUnidade,
} from '@/lib/importacao/correcoesInteligentes';
import { parseUnidadeImportacao } from '@/lib/importacao/tipos/insumos';

describe('parseNumeroPorExtenso', () => {
  it('converte números simples e centenas', () => {
    expect(parseNumeroPorExtenso('um')).toBe(1);
    expect(parseNumeroPorExtenso('dois')).toBe(2);
    expect(parseNumeroPorExtenso('três')).toBe(3);
    expect(parseNumeroPorExtenso('dez')).toBe(10);
    expect(parseNumeroPorExtenso('vinte')).toBe(20);
    expect(parseNumeroPorExtenso('cem')).toBe(100);
    expect(parseNumeroPorExtenso('duzentos')).toBe(200);
    expect(parseNumeroPorExtenso('trezentos')).toBe(300);
    expect(parseNumeroPorExtenso('quatrocentos')).toBe(400);
    expect(parseNumeroPorExtenso('quinhentos')).toBe(500);
    expect(parseNumeroPorExtenso('mil')).toBe(1000);
  });

  it('converte meio e frações', () => {
    expect(parseNumeroPorExtenso('meio')).toBe(0.5);
    expect(parseNumeroPorExtenso('1/2')).toBe(0.5);
    expect(parseQuantidadeFlexivel('1/4')).toBe(0.25);
  });

  it('converte compostos com "e"', () => {
    expect(parseNumeroPorExtenso('vinte e três')).toBe(23);
    expect(parseNumeroPorExtenso('quatrocentos e cinquenta')).toBe(450);
  });
});

describe('separarQuantidadeUnidade', () => {
  it('separa formatos comuns', () => {
    expect(separarQuantidadeUnidade('100g')).toEqual(
      expect.objectContaining({ quantidade: 100, unidade: 'g' }),
    );
    expect(separarQuantidadeUnidade('500ml')).toEqual(
      expect.objectContaining({ quantidade: 500, unidade: 'ml' }),
    );
    expect(separarQuantidadeUnidade('2kg')).toEqual(
      expect.objectContaining({ quantidade: 2, unidade: 'kg' }),
    );
    expect(separarQuantidadeUnidade('30un')).toEqual(
      expect.objectContaining({ quantidade: 30, unidade: 'unidade' }),
    );
    expect(separarQuantidadeUnidade('0,5kg')).toEqual(
      expect.objectContaining({ quantidade: 0.5, unidade: 'kg' }),
    );
    expect(separarQuantidadeUnidade('250 gr')).toEqual(
      expect.objectContaining({ quantidade: 250, unidade: 'g' }),
    );
    expect(separarQuantidadeUnidade('3 litros')).toEqual(
      expect.objectContaining({ quantidade: 3, unidade: 'L' }),
    );
  });

  it('Cenário 6: 10m → 10 + m', () => {
    expect(separarQuantidadeUnidade('10m')).toEqual(
      expect.objectContaining({ quantidade: 10, unidade: 'm' }),
    );
  });

  it('Cenário 7: rolo 10m → identifica 10 m', () => {
    expect(separarQuantidadeUnidade('rolo 10m')).toEqual(
      expect.objectContaining({ quantidade: 10, unidade: 'm' }),
    );
  });

  it('Cenário 8: rolo c/ 10 m → identifica 10 m', () => {
    expect(separarQuantidadeUnidade('rolo c/ 10 m')).toEqual(
      expect.objectContaining({ quantidade: 10, unidade: 'm' }),
    );
  });
});

describe('parseUnidadeImportacao — sinônimos', () => {
  it('normaliza variações', () => {
    expect(parseUnidadeImportacao('Gr')).toBe('g');
    expect(parseUnidadeImportacao('gramas')).toBe('g');
    expect(parseUnidadeImportacao('Kg')).toBe('kg');
    expect(parseUnidadeImportacao('quilo')).toBe('kg');
    expect(parseUnidadeImportacao('quilos')).toBe('kg');
    expect(parseUnidadeImportacao('Litros')).toBe('L');
    expect(parseUnidadeImportacao('Unidade')).toBe('unidade');
  });

  it('Cenário 9: metros → m', () => {
    expect(parseUnidadeImportacao('metros')).toBe('m');
    expect(parseUnidadeImportacao('metro')).toBe('m');
  });

  it('Cenário 10: centímetros → cm', () => {
    expect(parseUnidadeImportacao('centímetros')).toBe('cm');
    expect(parseUnidadeImportacao('centimetros')).toBe('cm');
    expect(parseUnidadeImportacao('milímetros')).toBe('mm');
    expect(parseUnidadeImportacao('milimetros')).toBe('mm');
  });
});

describe('analisarCorrecoesFichas', () => {
  const mapeamento = {
    Produto: 'produto',
    Ingrediente: 'ingrediente',
    Quantidade: 'quantidade',
    Unidade: 'unidade',
  };

  it('detecta extenso, juntas, normalização e unidade inválida', () => {
    const { correcoes } = analisarCorrecoesFichas({
      mapeamento,
      linhas: [
        {
          Produto: 'Bolo',
          Ingrediente: 'Farinha',
          Quantidade: 'quatrocentos',
          Unidade: 'Gr',
        },
        {
          Produto: 'Bolo',
          Ingrediente: 'Açúcar',
          Quantidade: '100g',
          Unidade: '',
        },
        {
          Produto: 'Bolo',
          Ingrediente: 'Leite',
          Quantidade: '150',
          Unidade: '5',
        },
      ],
    });

    expect(correcoes.some((c) => c.tipo === 'quantidade-extenso')).toBe(true);
    expect(correcoes.some((c) => c.tipo === 'unidade-normalizada')).toBe(true);
    expect(correcoes.some((c) => c.tipo === 'quantidade-unidade-juntas')).toBe(true);
    expect(correcoes.some((c) => c.tipo === 'unidade-escolha' && c.valorOriginal === '5')).toBe(
      true,
    );
  });

  it('anexa detalhe de produto/ingrediente na correção manual', () => {
    const { correcoes } = analisarCorrecoesFichas({
      mapeamento,
      linhas: [
        {
          Produto: 'Bolo de Cenoura',
          Ingrediente: 'Manteiga sem Sal',
          Quantidade: '150',
          Unidade: '5',
        },
        {
          Produto: 'Bolo de Cenoura',
          Ingrediente: 'Farinha',
          Quantidade: '400',
          Unidade: 'g',
        },
      ],
    });

    const escolha = correcoes.find((c) => c.tipo === 'unidade-escolha');
    expect(escolha?.detalhe).toEqual({
      produto: 'Bolo de Cenoura',
      ingrediente: 'Manteiga sem Sal',
      quantidade: '150',
      unidade: '5',
      indiceLinha: 0,
    });
  });

  it('agrupa pendências manuais por receita', () => {
    const linhas = [
      {
        Produto: 'Bolo de Cenoura',
        Ingrediente: 'Manteiga sem Sal',
        Quantidade: '150',
        Unidade: '5',
      },
      {
        Produto: 'Bolo de Cenoura',
        Ingrediente: 'Açúcar',
        Quantidade: 'quatrocentos x',
        Unidade: 'g',
      },
      {
        Produto: 'Brownie',
        Ingrediente: 'Chocolate',
        Quantidade: '100',
        Unidade: 'xyz',
      },
    ];
    const { correcoes } = analisarCorrecoesFichas({ mapeamento, linhas });
    const grupos = agruparPendenciasPorReceita({
      correcoes,
      mapeamento,
      fontes: [{ linhas }],
    });

    expect(grupos).toHaveLength(2);
    const bolo = grupos.find((g) => g.produto === 'Bolo de Cenoura');
    expect(bolo).toBeDefined();
    expect(bolo!.pendencias.length).toBeGreaterThanOrEqual(2);
    expect(bolo!.ingredientes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ingrediente: 'Manteiga sem Sal',
          problematico: true,
          problemaUnidade: true,
        }),
      ]),
    );
  });

  it('aplica patches aceitos na planilha', () => {
    const { correcoes } = analisarCorrecoesFichas({
      mapeamento,
      linhas: [
        {
          Produto: 'Bolo',
          Ingrediente: 'Farinha',
          Quantidade: 'quatrocentos',
          Unidade: 'gramas',
        },
      ],
    });

    const planilha = aplicarCorrecoesNaPlanilha(
      {
        nomeArquivo: 'teste.xlsx',
        cabecalhos: ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],
        linhas: [
          {
            Produto: 'Bolo',
            Ingrediente: 'Farinha',
            Quantidade: 'quatrocentos',
            Unidade: 'gramas',
          },
        ],
        totalLinhasArquivo: 1,
      },
      correcoes,
    );

    expect(planilha.linhas[0].Quantidade).toBe('400');
    expect(planilha.linhas[0].Unidade).toBe('g');
  });
});

describe('editar correção manual já resolvida', () => {
  const mapeamento = {
    Produto: 'produto',
    Ingrediente: 'ingrediente',
    Quantidade: 'quantidade',
    Unidade: 'unidade',
  };

  it('Cenário 4: resolve Creme de Leite → g e depois edita para ml', () => {
    const { correcoes } = analisarCorrecoesFichas({
      mapeamento,
      linhas: [
        {
          Produto: 'Torta',
          Ingrediente: 'Creme de Leite',
          Quantidade: '200',
          Unidade: 'un (200g)',
        },
      ],
    });
    const escolha = correcoes.find((c) => c.tipo === 'unidade-escolha');
    expect(escolha).toBeTruthy();
    const valorOriginal = escolha!.valorOriginal;

    let atual = escolherUnidadeCorrecao(correcoes, escolha!.id, 'g');
    let resolvida = atual.find((c) => c.id === escolha!.id)!;
    expect(resolvida.estado).toBe('aceita');
    expect(resolvida.unidadeEscolhida).toBe('g');
    expect(resolvida.valorCorrigidoExibicao).toBe('g');

    atual = escolherUnidadeCorrecao(atual, escolha!.id, 'ml');
    resolvida = atual.find((c) => c.id === escolha!.id)!;
    expect(resolvida.unidadeEscolhida).toBe('ml');
    expect(resolvida.valorCorrigidoExibicao).toBe('ml');
    expect(resolvida.valorOriginal).toBe(valorOriginal);
  });

  it('Cenário 5: ao editar, linha original permanece preservada', () => {
    const { correcoes } = analisarCorrecoesFichas({
      mapeamento,
      linhas: [
        {
          Produto: 'Torta',
          Ingrediente: 'Creme de Leite',
          Quantidade: '200',
          Unidade: 'un (200g)',
        },
      ],
    });
    const escolha = correcoes.find((c) => c.tipo === 'unidade-escolha')!;
    const patchesOriginais = escolha.patches.map((p) => p.valorOriginal);
    const apos = escolherUnidadeCorrecao(
      escolherUnidadeCorrecao(correcoes, escolha.id, 'g'),
      escolha.id,
      'ml',
    );
    const editada = apos.find((c) => c.id === escolha.id)!;
    expect(editada.patches.map((p) => p.valorOriginal)).toEqual(patchesOriginais);
    expect(editada.valorOriginal).toBe('un (200g)');
    expect(editada.detalhe?.ingrediente).toBe('Creme de Leite');
  });
});

describe('formas de embalagem → unidades (anti R$ 0,00 Fita)', () => {
  it('rolo + qtd 10 vira unidade-normalizada (não unidade-escolha)', () => {
    const { correcoes } = analisarCorrecoesInsumos({
      mapeamento: {
        Nome: 'nome',
        Quantidade: 'quantidade',
        Unidade: 'unidade',
        Preço: 'preco',
      },
      linhas: [
        {
          Nome: 'Fita de Cetim',
          Quantidade: '10',
          Unidade: 'rolo',
          Preço: '6,00',
        },
      ],
    });
    expect(correcoes.some((c) => c.tipo === 'unidade-escolha')).toBe(false);
    const norm = correcoes.find((c) => c.tipo === 'unidade-normalizada');
    expect(norm?.valorOriginal).toBe('rolo');
    expect(norm?.estado).toBe('aceita');
    expect(norm?.patches[0]?.valorCorrigido.toLowerCase()).toMatch(/^un/);
  });

  it('pacote + qtd 100 também normaliza para un', () => {
    const { correcoes } = analisarCorrecoesInsumos({
      mapeamento: {
        Nome: 'nome',
        Quantidade: 'quantidade',
        Unidade: 'unidade',
        Preço: 'preco',
      },
      linhas: [
        {
          Nome: 'Papel Celofane p/ Bem-Casado',
          Quantidade: '100',
          Unidade: 'pacote',
          Preço: '14,00',
        },
      ],
    });
    expect(correcoes.some((c) => c.tipo === 'unidade-escolha')).toBe(false);
    expect(
      correcoes.some(
        (c) => c.tipo === 'unidade-normalizada' && c.valorOriginal.toLowerCase() === 'pacote',
      ),
    ).toBe(true);
  });
});
