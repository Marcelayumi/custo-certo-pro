import { describe, expect, it, vi } from 'vitest';
import { CAMPOS_FICHA } from '@/lib/importacao/tipos/fichas';
import { prepararImportacaoFichas } from '@/lib/importacao/prepararImportacaoFichas';
import {
  construirPreVisualizacaoFichas,
  linhaFichaPodeImportar,
  linhaFichaPodePreparar,
} from '@/lib/importacao/validarFichas';

describe('prepararImportacaoFichas', () => {
  it('cria produto e vincula ingrediente já selecionado (sem inventar compra)', async () => {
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
      produtos: [],
      insumos: [],
    });

    // Simula revisão: usuário vinculou/cadastrou o ingrediente antes de Preparar
    linhas[0] = {
      ...linhas[0],
      decisaoInsumoAusente: 'selecionar',
      insumoSelecionadoId: 'i-novo',
      insumoAusenteNome: undefined,
      avisos: linhas[0].avisos.filter((a) => a.codigo !== 'insumo-nao-encontrado'),
      status: 'produto-nao-encontrado',
    };

    expect(linhaFichaPodePreparar(linhas[0])).toBe(true);

    const criarProduto = vi.fn(async () => ({ id: 'p-novo', nome: 'Bolo de Chocolate' }));
    const criarInsumo = vi.fn(async () => ({ id: 'i-x', nome: 'x' }));

    const { linhas: preparadas, resumo } = await prepararImportacaoFichas({
      linhas,
      persistencia: {
        criarProduto,
        criarInsumo,
        salvarFicha: vi.fn(),
      },
    });

    expect(criarProduto).toHaveBeenCalledTimes(1);
    expect(criarInsumo).not.toHaveBeenCalled();
    expect(resumo.produtosCriados).toBe(1);
    expect(resumo.insumosCriados).toBe(0);
    expect(preparadas[0].status).toBe('ok');
    expect(preparadas[0].produtoAusenteNome).toBeUndefined();
    expect(preparadas[0].insumoSelecionadoId).toBe('i-novo');
    expect(preparadas[0].registro?.quantidade).toBe(100);
    expect(linhaFichaPodeImportar(preparadas[0])).toBe(true);
  });

  it('não trata ausência de cadastro como campo faltando', () => {
    const { linhas } = construirPreVisualizacaoFichas({
      linhas: [
        {
          Produto: 'Brownie',
          Ingrediente: 'Farinha',
          Quantidade: '200',
          Unidade: 'g',
        },
      ],
      mapeamento: {
        Produto: CAMPOS_FICHA.produto,
        Ingrediente: CAMPOS_FICHA.ingrediente,
        Quantidade: CAMPOS_FICHA.quantidade,
        Unidade: CAMPOS_FICHA.unidade,
      },
      produtos: [{ id: 'p1', nome: 'Brownie' }],
      insumos: [],
    });

    expect(linhas[0].status).toBe('insumo-nao-encontrado');
    expect(linhas[0].avisos.every((a) => a.codigo !== 'campo-faltando')).toBe(true);
    expect(linhas[0].registro?.nomeInsumo).toBe('Farinha');
    expect(linhaFichaPodePreparar(linhas[0])).toBe(false);
  });
});
