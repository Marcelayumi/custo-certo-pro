import { describe, expect, it } from 'vitest';
import { CAMPOS_FICHA } from '@/lib/importacao/tipos/fichas';
import {
  construirPreVisualizacaoFichas,
  linhaFichaPodeImportar,
  linhaFichaPodePreparar,
} from '@/lib/importacao/validarFichas';
import { construirPreVisualizacaoInsumos } from '@/lib/importacao/validarInsumos';
import { CAMPOS_INSUMO } from '@/lib/importacao/tipos/insumos';

/**
 * Diagnóstico + regressão da causa raiz: registros "—" + status "Campo faltando"
 * mesmo com decisão "Criar ingrediente" marcada.
 *
 * CAUSA RAIZ (confirmada):
 * 1. INSUMOS: registro só era montado se status===ok|duplicado → nome existia mas UI via "—"
 * 2. INSUMOS: linhas sem nome entravam na revisão como fantasmas
 * 3. FICHAS: sem coluna produto e sem nomeProdutoPadrao → campo-faltando + registro null
 *    enquanto insumoAusenteNome/decisão "criar" ainda apareciam (radios órfãos)
 */
describe('diagnóstico pipeline revisão', () => {
  it('INSUMOS: com nome e preço inválido, registro mantém o nome (não vira —)', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Cacau Alcalino 100%',
          Preço: '0',
          Quantidade: '1000',
          Unidade: 'g',
        },
      ],
      mapeamento: {
        Nome: CAMPOS_INSUMO.nome,
        Preço: CAMPOS_INSUMO.preco,
        Quantidade: CAMPOS_INSUMO.quantidade,
        Unidade: CAMPOS_INSUMO.unidade,
      },
      existentes: [],
    });

    expect(linhas).toHaveLength(1);
    expect(linhas[0].registro?.nome).toBe('Cacau Alcalino 100%');
    expect(linhas[0].status).toBe('valor-invalido');
  });

  it('INSUMOS: linha sem nome NÃO entra na revisão', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        { Nome: '', Preço: '10', Quantidade: '1', Unidade: 'g' },
        { Nome: 'Farinha', Preço: '10', Quantidade: '1000', Unidade: 'g' },
      ],
      mapeamento: {
        Nome: CAMPOS_INSUMO.nome,
        Preço: CAMPOS_INSUMO.preco,
        Quantidade: CAMPOS_INSUMO.quantidade,
        Unidade: CAMPOS_INSUMO.unidade,
      },
      existentes: [],
    });

    expect(linhas).toHaveLength(1);
    expect(linhas[0].registro?.nome).toBe('Farinha');
    expect(linhas.every((l) => l.registro?.nome)).toBe(true);
  });

  it('FICHAS: sem coluna produto + nomeProdutoPadrao → registro completo e status resolvível', () => {
    const { linhas } = construirPreVisualizacaoFichas({
      linhas: [
        {
          Ingrediente: 'Cacau Alcalino 100%',
          Quantidade: '50',
          Unidade: 'g',
        },
      ],
      mapeamento: {
        Ingrediente: CAMPOS_FICHA.ingrediente,
        Quantidade: CAMPOS_FICHA.quantidade,
        Unidade: CAMPOS_FICHA.unidade,
      },
      produtos: [],
      insumos: [{ id: '1', nome: 'Açúcar' }],
      nomeProdutoPadrao: 'Brownie',
    });

    expect(linhas).toHaveLength(1);
    expect(linhas[0].registro).toEqual({
      nomeProduto: 'Brownie',
      nomeInsumo: 'Cacau Alcalino 100%',
      quantidade: 50,
      unidade: 'g',
      papelItem: 'ingrediente',
    });
    // Não fica preso em campo-faltando — ausências viram status resolvível
    expect(linhas[0].status).toBe('produto-nao-encontrado');
    expect(linhas[0].insumoAusenteNome).toBe('Cacau Alcalino 100%');
    expect(linhas[0].decisaoInsumoAusente).toBe('criar');
    expect(linhas[0].decisaoProdutoAusente).toBe('criar');
  });

  it('FICHAS: linha sem ingrediente permanece visível como pendência (nunca some)', () => {
    const { linhas, descartes } = construirPreVisualizacaoFichas({
      linhas: [
        { Produto: 'Brownie', Ingrediente: '', Quantidade: '10', Unidade: 'g' },
        {
          Produto: 'Brownie',
          Ingrediente: 'Cacau Alcalino 100%',
          Quantidade: '50',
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

    expect(linhas).toHaveLength(2);
    expect(linhas[0].status).toBe('campo-faltando');
    expect(linhas[0].registro?.nomeProduto).toBe('Brownie');
    expect(linhas[0].registro?.nomeInsumo).toBe('');
    expect(descartes.some((d) => d.motivoTecnico === 'ingrediente-nao-identificado')).toBe(true);
    expect(linhas[1].registro?.nomeInsumo).toBe('Cacau Alcalino 100%');
  });

  it('FICHAS: produto+ingrediente OK → aguarda preparação; criar sozinho NÃO importa', () => {
    const { linhas } = construirPreVisualizacaoFichas({
      linhas: [
        {
          Produto: 'Brownie',
          Ingrediente: 'Cacau Alcalino 100%',
          Quantidade: '50',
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
      insumos: [{ id: '1', nome: 'Açúcar' }],
    });

    expect(linhas[0].registro).toEqual({
      nomeProduto: 'Brownie',
      nomeInsumo: 'Cacau Alcalino 100%',
      quantidade: 50,
      unidade: 'g',
      papelItem: 'ingrediente',
    });
    expect(linhas[0].status).toBe('insumo-nao-encontrado');
    expect(linhas[0].decisaoInsumoAusente).toBe('criar');
    // Decisão "criar" sozinha NÃO prepara — exige cadastro com dados de compra
    expect(linhaFichaPodePreparar(linhas[0])).toBe(false);
    expect(linhaFichaPodeImportar(linhas[0])).toBe(false);
  });
});
