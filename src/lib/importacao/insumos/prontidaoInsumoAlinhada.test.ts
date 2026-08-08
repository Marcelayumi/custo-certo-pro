import { describe, expect, it, vi } from 'vitest';
import { CAMPOS_INSUMO } from '@/lib/importacao/tipos/insumos';
import { criarPayloadApiFromForm } from '@/lib/api/insumoMappers';
import {
  avaliarProntidaoInsumoImportacao,
  rotuloStatusProntidaoInsumo,
} from '@/lib/importacao/insumos/avaliarProntidaoInsumoImportacao';
import { prepararImportacaoInsumos } from '@/lib/importacao/prepararImportacaoInsumos';
import {
  aplicarRegistroCorrigidoInsumo,
  construirPreVisualizacaoInsumos,
  contarPendenciasCompraInsumos,
  linhaInsumoPodePreparar,
  paraInsumoInput,
} from '@/lib/importacao/validarInsumos';

const MAPEAMENTO = {
  Nome: CAMPOS_INSUMO.nome,
  Preço: CAMPOS_INSUMO.preco,
  Quantidade: CAMPOS_INSUMO.quantidade,
  Unidade: CAMPOS_INSUMO.unidade,
  'Unidade de uso': CAMPOS_INSUMO.unidade_uso,
};

describe('prontidão alinhada — catálogo vazio (homologação)', () => {
  it('UI e preparador concordam: 3 prontos → 3 preparados com payload completo', async () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Farinha de Trigo',
          Preço: '24,90',
          Quantidade: '5',
          Unidade: 'kg',
          'Unidade de uso': 'g',
        },
        {
          Nome: 'Açúcar Refinado',
          Preço: '21,50',
          Quantidade: '5',
          Unidade: 'kg',
          'Unidade de uso': 'g',
        },
        {
          Nome: 'Ovos',
          Preço: '14,90',
          Quantidade: '12',
          Unidade: 'un',
          'Unidade de uso': 'un',
        },
      ],
      mapeamento: MAPEAMENTO,
      existentes: [],
    });

    expect(linhas).toHaveLength(3);

    const farinha = linhas[0]!;
    const avFarinha = avaliarProntidaoInsumoImportacao(farinha);
    expect(avFarinha.pronto).toBe(true);
    expect(avFarinha.acao).toBe('criar');
    expect(avFarinha.pendencias).toEqual([]);
    // Decisão criar NÃO exige insumoId / duplicadoIdExistente
    expect(farinha.duplicadoIdExistente).toBeUndefined();
    expect(farinha.insumoSelecionadoId).toBeUndefined();
    expect(rotuloStatusProntidaoInsumo(farinha)).toBe('Pronto para criar');
    expect(rotuloStatusProntidaoInsumo(farinha)).not.toMatch(/não encontrado/i);

    const form = paraInsumoInput(farinha.registro!);
    expect(form).toMatchObject({
      nome: 'Farinha de Trigo',
      custo_embalagem: 24.9,
      quantidade_embalagem: 5000,
      unidade_base: 'g',
      categoria: 'ingrediente',
    });
    expect(criarPayloadApiFromForm(form).tipo).toBe('INGREDIENTE');

    const contagem = contarPendenciasCompraInsumos(linhas);
    expect(contagem.prontas).toBe(3);
    expect(contagem.pendentes).toBe(0);
    expect(linhas.filter(linhaInsumoPodePreparar)).toHaveLength(3);
    expect(contagem.prontas).toBe(linhas.filter(linhaInsumoPodePreparar).length);

    const criar = vi.fn(async (payload: ReturnType<typeof paraInsumoInput>) => {
      expect(payload.nome).toBeTruthy();
      expect(payload.custo_embalagem).toBeGreaterThan(0);
      expect(payload.quantidade_embalagem).toBeGreaterThan(0);
      expect(payload.unidade_base).toBeTruthy();
      return {};
    });

    const { linhas: prep, resumo } = await prepararImportacaoInsumos({
      linhas,
      persistencia: { criar, atualizar: vi.fn() },
    });

    expect(resumo.erros).toEqual([]);
    expect(resumo.criados).toBe(3);
    expect(criar).toHaveBeenCalledTimes(3);
    expect(prep.every((l) => l.preparadoNaImportacao && l.status === 'ok')).toBe(true);
    // Após preparar, contador de "prontas" inclui já preparadas; preparáveis = 0
    expect(prep.filter(linhaInsumoPodePreparar)).toHaveLength(0);
    expect(contarPendenciasCompraInsumos(prep).prontas).toBe(3);
  });

  it('campo obrigatório ausente: UI deixa de considerar pronto e motivo é identificável', () => {
    const base = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Farinha de Trigo',
          Preço: '24,90',
          Quantidade: '5',
          Unidade: 'kg',
        },
      ],
      mapeamento: MAPEAMENTO,
      existentes: [],
    })[0]!;

    expect(avaliarProntidaoInsumoImportacao(base).pronto).toBe(true);

    const semPreco = aplicarRegistroCorrigidoInsumo(base, {
      preco: 0,
      quantidade: 5,
      unidade: 'kg',
    });
    // aplicarRegistroCorrigido com preco 0 → valor-invalido
    const av = avaliarProntidaoInsumoImportacao(semPreco);
    expect(av.pronto).toBe(false);
    expect(av.pendencias.some((p) => /preço/i.test(p))).toBe(true);
    expect(contarPendenciasCompraInsumos([semPreco]).prontas).toBe(0);
    expect(linhaInsumoPodePreparar(semPreco)).toBe(false);
  });

  it('falha na persistência: não descarta em silêncio e expõe a mensagem na linha', async () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Farinha de Trigo',
          Preço: '24,90',
          Quantidade: '5',
          Unidade: 'kg',
        },
      ],
      mapeamento: MAPEAMENTO,
      existentes: [],
    });

    const { linhas: apos, resumo } = await prepararImportacaoInsumos({
      linhas,
      persistencia: {
        criar: async () => {
          throw new Error('Não foi possível conectar ao servidor.');
        },
        atualizar: vi.fn(),
      },
    });

    expect(resumo.erros).toHaveLength(1);
    expect(resumo.erros[0]?.mensagem).toMatch(/servidor|conectar/i);
    expect(resumo.criados).toBe(0);
    expect(apos[0]?.preparadoNaImportacao).toBeFalsy();
    expect(apos[0]?.avisos[0]?.mensagem).toMatch(/servidor|conectar/i);
    // Continua preparável para retry
    expect(linhaInsumoPodePreparar(apos[0]!)).toBe(true);
    expect(rotuloStatusProntidaoInsumo(apos[0]!)).toMatch(/servidor|conectar/i);
  });

  it('nunca exige insumoId quando a ação é criar', () => {
    const linha = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Farinha de Trigo',
          Preço: '10',
          Quantidade: '1000',
          Unidade: 'g',
        },
      ],
      mapeamento: MAPEAMENTO,
      existentes: [],
    })[0]!;

    const av = avaliarProntidaoInsumoImportacao(linha);
    expect(av.acao).toBe('criar');
    expect(av.pronto).toBe(true);
    expect(linha.duplicadoIdExistente).toBeUndefined();
    expect(linha.insumoSelecionadoId).toBeUndefined();
  });
});
