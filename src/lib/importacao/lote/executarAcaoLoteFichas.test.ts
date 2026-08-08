import { describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { planilhaDeAba } from '@/lib/importacao/lote/lerFontesImportacao';
import {
  construirFichasLote,
  contagemFichasLote,
  fichaLoteEstaPronta,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { executarAcaoLoteFichas } from '@/lib/importacao/lote/executarAcaoLoteFichas';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';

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

describe('executarAcaoLoteFichas — Confirmar persiste de verdade', () => {
  it('criar-todos-produtos chama a API e remove pendência de produto', async () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha', 200, 'g'],
        ['Açúcar', 100, 'g'],
      ],
      { nomeAba: 'Brownie', nomeProdutoSugerido: 'Brownie' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [],
      insumos: [
        { id: 'i1', nome: 'Farinha' },
        { id: 'i2', nome: 'Açúcar' },
      ],
    });

    expect(fichaLoteEstaPronta(cards[0])).toBe(false);
    expect(cards[0].pendencias.some((p) => p.tipo === 'produto-inexistente')).toBe(true);

    const criarProduto = vi.fn(async () => ({ id: 'p-novo', nome: 'Brownie' }));
    const criarInsumo = vi.fn(async () => ({ id: 'i-x', nome: 'x' }));

    const { cards: apos, resumo } = await executarAcaoLoteFichas({
      cards,
      acao: { tipo: 'criar-todos-produtos' },
      mapeamento,
      insumosExistentes: [
        { id: 'i1', nome: 'Farinha' },
        { id: 'i2', nome: 'Açúcar' },
      ],
      persistencia: {
        criarProduto,
        criarInsumo,
        salvarFicha: vi.fn(),
      },
    });

    expect(criarProduto).toHaveBeenCalledTimes(1);
    expect(criarInsumo).not.toHaveBeenCalled();
    expect(resumo.produtosCriados).toBe(1);
    expect(apos[0].produtoEncontrado).toBe(true);
    expect(apos[0].pendencias.some((p) => p.tipo === 'produto-inexistente')).toBe(false);
    expect(fichaLoteEstaPronta(apos[0])).toBe(true);
    expect(contagemFichasLote(apos).prontas).toBe(1);
  });

  it('criar-todos-insumos só vincula existentes/semelhantes — nunca cria com dados da receita', async () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha de trigo', 200, 'g'],
        ['Cacau Alcalino', 50, 'g'],
      ],
      { nomeAba: 'Bolo', nomeProdutoSugerido: 'Bolo' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const insumos = [{ id: 'i-farinha', nome: 'Farinha' }];
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos,
    });

    const criarProduto = vi.fn(async () => ({ id: 'p-x', nome: 'x' }));
    const criarInsumo = vi.fn(async (input: { nome: string }) => ({
      id: 'i-cacau',
      nome: input.nome,
    }));

    const { cards: apos, resumo } = await executarAcaoLoteFichas({
      cards,
      acao: { tipo: 'criar-todos-insumos' },
      mapeamento,
      insumosExistentes: insumos,
      persistencia: {
        criarProduto,
        criarInsumo,
        salvarFicha: vi.fn(),
        resolverInsumoId: (n) => (n === 'farinha' ? 'i-farinha' : undefined),
      },
    });

    expect(criarProduto).not.toHaveBeenCalled();
    expect(criarInsumo).not.toHaveBeenCalled();
    expect(resumo.insumosCriados).toBe(0);
    // Farinha semelhante vinculada; Cacau permanece pendente (sem compra inventada)
    expect(
      apos[0].linhas.some(
        (l) => l.registro?.nomeInsumo.toLowerCase().includes('cacau') && l.insumoAusenteNome,
      ),
    ).toBe(true);
    expect(fichaLoteEstaPronta(apos[0])).toBe(false);
  });
});
