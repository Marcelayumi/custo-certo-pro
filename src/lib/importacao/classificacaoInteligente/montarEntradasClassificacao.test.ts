import { describe, expect, it } from 'vitest';
import { montarEntradasClassificacaoInteligente } from '@/lib/importacao/classificacaoInteligente/montarEntradasClassificacao';
import type { FichaLoteCard } from '@/lib/importacao/lote/tiposLote';

function cardParcial(
  parcial: Partial<FichaLoteCard> & Pick<FichaLoteCard, 'id' | 'nomeProduto'>,
): FichaLoteCard {
  return {
    itemId: parcial.id,
    nomeArquivo: 'teste.xlsx',
    origensAbas: [],
    linhas: [],
    status: 'importada',
    pendencias: [],
    quantidadeIngredientes: 0,
    quantidadeEmbalagens: 0,
    produtoEncontrado: true,
    decisoesInsumos: {},
    decisoesUnidades: {},
    ...parcial,
  };
}

describe('montarEntradasClassificacaoInteligente', () => {
  it('monta uso estrutural e embalagem a partir dos cards importados', () => {
    const creme = cardParcial({
      id: 'c1',
      nomeProduto: 'Creme Belga',
      linhas: [
        {
          indice: 0,
          numeroLinhaPlanilha: 2,
          registro: {
            nomeProduto: 'Creme Belga',
            nomeInsumo: 'Leite',
            quantidade: 1,
            unidade: 'L',
          },
          erros: [],
          avisos: [],
        } as FichaLoteCard['linhas'][number],
      ],
    });
    const bolo = cardParcial({
      id: 'c2',
      nomeProduto: 'Bolo Prestígio',
      quantidadeEmbalagens: 1,
      linhas: [
        {
          indice: 0,
          numeroLinhaPlanilha: 2,
          registro: {
            nomeProduto: 'Bolo Prestígio',
            nomeInsumo: 'Creme Belga',
            quantidade: 200,
            unidade: 'g',
          },
          erros: [],
          avisos: [],
        } as FichaLoteCard['linhas'][number],
        {
          indice: 1,
          numeroLinhaPlanilha: 3,
          registro: {
            nomeProduto: 'Bolo Prestígio',
            nomeInsumo: 'Caixa',
            quantidade: 1,
            unidade: 'un',
            papelItem: 'embalagem',
          },
          erros: [],
          avisos: [],
        } as FichaLoteCard['linhas'][number],
      ],
    });

    const entradas = montarEntradasClassificacaoInteligente({
      cards: [creme, bolo],
      produtos: [
        { id: 'p1', nome: 'Creme Belga', tipo: 'preparo' },
        { id: 'p2', nome: 'Bolo Prestígio', tipo: 'unitario' },
      ],
    });

    const porNome = Object.fromEntries(entradas.map((e) => [e.nome, e]));
    expect(porNome['Creme Belga'].usadoEmFichas).toEqual(['Bolo Prestígio']);
    expect(porNome['Creme Belga'].possuiEmbalagem).toBe(false);
    expect(porNome['Bolo Prestígio'].usadoEmFichas).toEqual([]);
    expect(porNome['Bolo Prestígio'].possuiEmbalagem).toBe(true);
  });
});
