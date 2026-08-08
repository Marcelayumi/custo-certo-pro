import { describe, expect, it } from 'vitest';
import {
  analisarClassificacaoInteligenteProdutos,
  escolhaParaTipoCategoria,
  montarUsoEntreProdutosDoLote,
  rotuloClassificacaoInteligente,
} from '@/lib/importacao/classificacaoInteligente/analisarClassificacaoProdutos';
import type { ProdutoEntradaClassificacaoInteligente } from '@/lib/importacao/classificacaoInteligente/tipos';

function produto(
  parcial: Partial<ProdutoEntradaClassificacaoInteligente> &
    Pick<ProdutoEntradaClassificacaoInteligente, 'id' | 'nome'>,
): ProdutoEntradaClassificacaoInteligente {
  return {
    temFicha: true,
    ...parcial,
  };
}

describe('montarUsoEntreProdutosDoLote', () => {
  it('lista fichas que utilizam uma Base', () => {
    const mapa = montarUsoEntreProdutosDoLote([
      {
        nomeProduto: 'Creme Belga',
        nomesComponentes: ['Leite', 'Chocolate'],
      },
      {
        nomeProduto: 'Bolo Prestígio',
        nomesComponentes: ['Creme Belga', 'Coco'],
      },
      {
        nomeProduto: 'Bolo de Morango',
        nomesComponentes: ['Creme Belga', 'Morango'],
      },
      {
        nomeProduto: 'Bolo Red Velvet',
        nomesComponentes: ['Creme Belga', 'Corante'],
      },
    ]);

    expect(mapa.get('creme belga')).toEqual([
      'Bolo Prestígio',
      'Bolo de Morango',
      'Bolo Red Velvet',
    ]);
  });
});

describe('analisarClassificacaoInteligenteProdutos', () => {
  it('produto utilizado em outra ficha sugere Base para Produção', () => {
    const { sugestoes } = analisarClassificacaoInteligenteProdutos([
      produto({
        id: '1',
        nome: 'Creme Belga',
        usadoEmFichas: ['Bolo Prestígio', 'Bolo de Morango'],
      }),
    ]);

    expect(sugestoes[0].sugestao).toBe('base-producao');
    expect(sugestoes[0].fonte).toBe('estrutura');
    expect(sugestoes[0].confianca).toBe('alta');
    expect(sugestoes[0].motivo).toMatch(/Utilizado em 2 fichas/i);
    expect(sugestoes[0].usadoEmFichas).toHaveLength(2);
  });

  it('estrutura tem prioridade sobre o nome (mesmo com nome de doce)', () => {
    const { sugestoes } = analisarClassificacaoInteligenteProdutos([
      produto({
        id: '1',
        nome: 'Brigadeiro Gourmet',
        usadoEmFichas: ['Bolo de Chocolate'],
      }),
    ]);

    expect(sugestoes[0].sugestao).toBe('base-producao');
    expect(sugestoes[0].fonte).toBe('estrutura');
  });

  it('nomes conhecidos sugerem Doce ou Salgado', () => {
    const { sugestoes } = analisarClassificacaoInteligenteProdutos([
      produto({ id: '1', nome: 'Brigadeiro' }),
      produto({ id: '2', nome: 'Coxinha' }),
      produto({ id: '3', nome: 'Pão de Queijo' }),
      produto({ id: '4', nome: 'Bolo de Cenoura' }),
    ]);

    const porNome = Object.fromEntries(sugestoes.map((s) => [s.nome, s.sugestao]));
    expect(porNome.Brigadeiro).toBe('doce');
    expect(porNome.Coxinha).toBe('salgado');
    expect(porNome['Pão de Queijo']).toBe('salgado');
    expect(porNome['Bolo de Cenoura']).toBe('doce');
  });

  it('produtos industriais sem ficha sugerem Revenda', () => {
    const { sugestoes } = analisarClassificacaoInteligenteProdutos([
      produto({ id: '1', nome: 'Coca-Cola', temFicha: false }),
      produto({ id: '2', nome: 'Água Mineral', temFicha: false }),
      produto({ id: '3', nome: 'Suco Del Valle', temFicha: false }),
    ]);

    for (const s of sugestoes) {
      expect(s.sugestao).toBe('revenda');
      expect(s.confianca).toBe('alta');
      expect(s.motivo).toMatch(/industrializado|sem ficha/i);
    }
  });

  it('classifica confiança Alta / Média / Baixa', () => {
    const { sugestoes } = analisarClassificacaoInteligenteProdutos([
      produto({
        id: 'alta',
        nome: 'Ganache',
        usadoEmFichas: ['Bolo A', 'Bolo B'],
      }),
      produto({ id: 'media', nome: 'Brigadeiro' }),
      produto({ id: 'baixa', nome: 'Produto Misterioso XYZ' }),
    ]);

    const porId = Object.fromEntries(sugestoes.map((s) => [s.produtoId, s.confianca]));
    expect(porId.alta).toBe('alta');
    expect(porId.media).toBe('media');
    expect(porId.baixa).toBe('baixa');
  });

  it('não aplica classificação automaticamente — escolha inicia igual à sugestão e é editável', () => {
    const { sugestoes } = analisarClassificacaoInteligenteProdutos([
      produto({ id: '1', nome: 'Brigadeiro' }),
    ]);

    expect(sugestoes[0].escolha).toBe(sugestoes[0].sugestao);
    expect(sugestoes[0].escolha).toBe('doce');

    // Simula alteração do usuário (contrato da UI)
    const alterada = { ...sugestoes[0], escolha: 'salgado' as const };
    expect(alterada.escolha).toBe('salgado');
    expect(alterada.sugestao).toBe('doce');
  });

  it('nome de base sem uso estrutural reduz confiança', () => {
    const { sugestoes } = analisarClassificacaoInteligenteProdutos([
      produto({ id: '1', nome: 'Creme de Avelã' }),
    ]);

    expect(sugestoes[0].sugestao).toBe('base-producao');
    expect(sugestoes[0].fonte).toBe('nome');
    expect(sugestoes[0].confianca).toBe('media');
    expect(sugestoes[0].motivo).toMatch(/não é utilizado/i);
  });

  it('embalagem de venda reduz confiança quando uso estrutural é único', () => {
    const { sugestoes } = analisarClassificacaoInteligenteProdutos([
      produto({
        id: '1',
        nome: 'Creme Belga',
        usadoEmFichas: ['Bolo Único'],
        possuiEmbalagem: true,
      }),
    ]);

    expect(sugestoes[0].sugestao).toBe('base-producao');
    expect(sugestoes[0].confianca).toBe('media');
    expect(sugestoes[0].motivo).toMatch(/embalagem/i);
  });

  it('lista de utilização da Base permanece na sugestão', () => {
    const usadas = ['Bolo Prestígio', 'Bolo de Morango', 'Bolo Red Velvet'];
    const { sugestoes } = analisarClassificacaoInteligenteProdutos([
      produto({ id: '1', nome: 'Creme Belga', usadoEmFichas: usadas }),
    ]);

    expect(sugestoes[0].usadoEmFichas).toEqual(usadas);
  });
});

describe('escolhaParaTipoCategoria', () => {
  it('mapeia escolhas para tipo/categoria do catálogo sem fórmulas financeiras', () => {
    expect(escolhaParaTipoCategoria('base-producao')).toEqual({
      tipo: 'preparo',
      categoria: null,
    });
    expect(escolhaParaTipoCategoria('revenda')).toEqual({
      tipo: 'revenda',
      categoria: null,
    });
    expect(escolhaParaTipoCategoria('doce')).toEqual({
      tipo: 'unitario',
      categoria: 'doce',
    });
    expect(escolhaParaTipoCategoria('doce', 'receita')).toEqual({
      tipo: 'receita',
      categoria: 'doce',
    });
    expect(escolhaParaTipoCategoria('salgado')).toEqual({
      tipo: 'unitario',
      categoria: 'salgado',
    });
  });
});

describe('rotuloClassificacaoInteligente', () => {
  it('exibe rótulos amigáveis', () => {
    expect(rotuloClassificacaoInteligente('base-producao')).toBe('Base para Produção');
    expect(rotuloClassificacaoInteligente('revenda')).toBe('Revenda');
  });
});
