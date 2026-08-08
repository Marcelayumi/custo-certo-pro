import { describe, expect, it } from 'vitest';

import {

  detectarIndiceCabecalho,

  pontuarLinhaComoCabecalho,

} from '@/lib/importacao/detectarCabecalho';



describe('detectarCabecalho', () => {

  it('mantém cabeçalho na primeira linha (modelo simples)', () => {

    const matriz = [

      ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],

      ['Brownie', 'Farinha', '100', 'g'],

    ];

    expect(detectarIndiceCabecalho(matriz).indiceCabecalho).toBe(0);

  });



  it('detecta cabeçalho após título e linhas vazias', () => {

    const matriz = [

      ['Minha Ficha Técnica Completa'],

      ['Versão 2'],

      ['', '', ''],

      ['Ingrediente', 'Quantidade Utilizada', 'Unidade', 'Preço'],

      ['Leite', '200', 'ml', '1'],

    ];

    expect(detectarIndiceCabecalho(matriz).indiceCabecalho).toBe(3);

  });



  it('reconhece sinônimos comuns de confeitaria', () => {

    expect(

      pontuarLinhaComoCabecalho([

        'Ingrediente',

        'Quantidade Utilizada',

        'Unidade',

        'Custo Unitário',

        'Custo Total',

      ]),

    ).toBeGreaterThan(0);

  });

});


