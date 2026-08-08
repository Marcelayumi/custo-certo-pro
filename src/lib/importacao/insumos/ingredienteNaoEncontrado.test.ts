import { describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { planilhaDeAba } from '@/lib/importacao/lote/lerFontesImportacao';
import {
  construirFichasLote,
  contagemFichasLote,
  fichaLoteEstaPronta,
  recalcularStatusFicha,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { executarAcaoLoteFichas } from '@/lib/importacao/lote/executarAcaoLoteFichas';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import {
  montarInsumoInputDeCompra,
  PRECO_FICTICIO_IMPORTACAO_PROIBIDO,
} from '@/lib/importacao/insumos/regraQuantidadeFichaVsCompra';
import { prepararImportacaoFichas } from '@/lib/importacao/prepararImportacaoFichas';
import { CAMPOS_FICHA } from '@/lib/importacao/tipos/fichas';
import {
  construirPreVisualizacaoFichas,
  linhaFichaPodePreparar,
} from '@/lib/importacao/validarFichas';

function itemDePlanilha(
  linhas: (string | number)[][],
  opts?: { nomeAba?: string; nomeProdutoSugerido?: string },
): ItemImportacao {
  const nomeAba = opts?.nomeAba ?? 'Dados';
  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(linhas);
  XLSX.utils.book_append_sheet(wb, sheet, nomeAba);
  const planilha = planilhaDeAba(wb, nomeAba, 'teste.xlsx')!;
  return {
    id: `item-${nomeAba}`,
    nomeArquivo: 'teste.xlsx',
    nomeAba: opts?.nomeAba,
    nomeProdutoSugerido: opts?.nomeProdutoSugerido ?? opts?.nomeAba ?? '',
    origem: opts?.nomeAba ? 'aba' : 'arquivo',
    planilha,
  };
}

describe('Ingrediente não encontrado — quantidade receita ≠ compra', () => {
  it('CENÁRIO 1: ingrediente existente é reutilizado sem criar nem alterar compra', async () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha de Trigo', 400, 'g'],
      ],
      { nomeAba: 'Bolo', nomeProdutoSugerido: 'Bolo' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const insumos = [{ id: 'i-farinha', nome: 'Farinha de Trigo' }];
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos,
    });

    expect(cards[0].pendencias.some((p) => p.tipo === 'insumo-inexistente')).toBe(false);
    expect(fichaLoteEstaPronta(cards[0])).toBe(true);

    const criarInsumo = vi.fn();
    const { resumo } = await executarAcaoLoteFichas({
      cards,
      acao: { tipo: 'criar-todos-insumos' },
      mapeamento,
      insumosExistentes: insumos,
      persistencia: {
        criarProduto: vi.fn(),
        criarInsumo,
        salvarFicha: vi.fn(),
        resolverInsumoId: () => 'i-farinha',
      },
    });

    expect(criarInsumo).not.toHaveBeenCalled();
    expect(resumo.insumosCriados).toBe(0);
    expect(cards[0].linhas[0].registro?.quantidade).toBe(400);
  });

  it('CENÁRIO 2: inexistente não copia 350 g da receita para embalagem nem usa preço fictício', async () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Açúcar Refinado', 350, 'g'],
      ],
      { nomeAba: 'Bolo Cenoura', nomeProdutoSugerido: 'Bolo de Cenoura' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo de Cenoura' }],
      insumos: [],
    });

    expect(cards[0].pendencias.some((p) => p.tipo === 'insumo-inexistente')).toBe(true);
    expect(linhaFichaPodePreparar(cards[0].linhas[0])).toBe(false);

    const criarInsumo = vi.fn();
    const { cards: apos, resumo } = await executarAcaoLoteFichas({
      cards,
      acao: { tipo: 'criar-todos-insumos' },
      mapeamento,
      insumosExistentes: [],
      persistencia: {
        criarProduto: vi.fn(),
        criarInsumo,
        salvarFicha: vi.fn(),
      },
    });

    expect(criarInsumo).not.toHaveBeenCalled();
    expect(resumo.insumosCriados).toBe(0);
    expect(apos[0].pendencias.some((p) => p.tipo === 'insumo-inexistente')).toBe(true);
    expect(apos[0].linhas[0].registro?.quantidade).toBe(350);

    const payloadCompra = montarInsumoInputDeCompra({
      nome: 'Açúcar Refinado',
      custo_embalagem: 8.9,
      quantidadeEmbalagem: 5,
      unidadeCompra: 'kg',
    });
    expect(payloadCompra.quantidade_embalagem).toBe(5000);
    expect(payloadCompra.custo_embalagem).not.toBe(PRECO_FICTICIO_IMPORTACAO_PROIBIDO);
    expect(payloadCompra.quantidade_embalagem).not.toBe(350);
  });

  it('CENÁRIO 3: após cadastro com compra, vincula e remove pendência (sem F5)', () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Açúcar Refinado', 350, 'g'],
      ],
      { nomeAba: 'Bolo', nomeProdutoSugerido: 'Bolo' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [],
    });

    const card = cards[0];
    const chave = 'acucar refinado';
    const next = recalcularStatusFicha(
      {
        ...card,
        decisoesInsumos: {
          [chave]: { decisao: 'selecionar', insumoSelecionadoId: 'i-novo' },
        },
        linhas: card.linhas.map((l) => ({
          ...l,
          insumoAusenteNome: undefined,
          insumoSelecionadoId: 'i-novo',
          avisos: l.avisos.filter((a) => a.codigo !== 'insumo-nao-encontrado'),
          status: 'ok' as const,
        })),
      },
      mapeamento,
    );

    expect(next.pendencias.some((p) => p.tipo === 'insumo-inexistente')).toBe(false);
    expect(next.linhas[0].registro?.quantidade).toBe(350);
    expect(next.linhas[0].insumoSelecionadoId).toBe('i-novo');
    expect(fichaLoteEstaPronta(next)).toBe(true);
    expect(contagemFichasLote([next]).prontas).toBe(1);
  });

  it('CENÁRIO 4: cancelar (não salvar) mantém pendência e quantidade da receita', () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Açúcar Refinado', 350, 'g'],
      ],
      { nomeAba: 'Bolo', nomeProdutoSugerido: 'Bolo' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [],
    });

    // Simula "abriu modal e cancelou": cards inalterados
    expect(cards[0].pendencias.some((p) => p.tipo === 'insumo-inexistente')).toBe(true);
    expect(cards[0].linhas[0].registro?.quantidade).toBe(350);
    expect(fichaLoteEstaPronta(cards[0])).toBe(false);
  });

  it('CENÁRIO 5: vincular existente remove pendência e preserva quantidade/unidade', () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Açúcar Refinado', 350, 'g'],
      ],
      { nomeAba: 'Bolo', nomeProdutoSugerido: 'Bolo' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [],
    });

    const next = recalcularStatusFicha(
      {
        ...cards[0],
        decisoesInsumos: {
          'acucar refinado': { decisao: 'selecionar', insumoSelecionadoId: 'i-acucar' },
        },
      },
      mapeamento,
    );

    expect(next.linhas[0].insumoAusenteNome).toBeUndefined();
    expect(next.linhas[0].insumoSelecionadoId).toBe('i-acucar');
    expect(next.linhas[0].registro?.quantidade).toBe(350);
    expect(next.linhas[0].registro?.unidade).toBe('g');
    expect(next.pendencias.some((p) => p.tipo === 'insumo-inexistente')).toBe(false);
  });

  it('CENÁRIO 6: preparar não cria preço/quantidade fictícios a partir da ficha', async () => {
    const { linhas } = construirPreVisualizacaoFichas({
      linhas: [
        {
          Produto: 'Bolo de Chocolate',
          Ingrediente: 'Cacau Alcalino 100%',
          Quantidade: '100',
          Unidade: 'g',
        },
      ],
      mapeamento: {
        Produto: CAMPOS_FICHA.produto,
        Ingrediente: CAMPOS_FICHA.ingrediente,
        Quantidade: CAMPOS_FICHA.quantidade,
        Unidade: CAMPOS_FICHA.unidade,
      },
      produtos: [{ id: 'p1', nome: 'Bolo de Chocolate' }],
      insumos: [],
    });

    expect(linhaFichaPodePreparar(linhas[0])).toBe(false);

    const criarInsumo = vi.fn();
    const { resumo } = await prepararImportacaoFichas({
      linhas,
      persistencia: {
        criarProduto: vi.fn(),
        criarInsumo,
        salvarFicha: vi.fn(),
      },
    });

    expect(criarInsumo).not.toHaveBeenCalled();
    expect(resumo.insumosCriados).toBe(0);
  });

  it('CENÁRIO 6b: payload de compra exige dados reais (sem 0,01)', () => {
    const payload = montarInsumoInputDeCompra({
      nome: 'Açúcar',
      custo_embalagem: 8.9,
      quantidadeEmbalagem: 5,
      unidadeCompra: 'kg',
    });
    expect(payload.custo_embalagem).toBe(8.9);
    expect(payload.quantidade_embalagem).toBe(5000);
    expect(payload.custo_embalagem).not.toBe(PRECO_FICTICIO_IMPORTACAO_PROIBIDO);
  });
});
