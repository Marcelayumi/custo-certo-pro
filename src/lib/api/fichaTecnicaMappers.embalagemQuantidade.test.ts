import { describe, expect, it } from 'vitest';
import {
  fichaDetailParaFormulario,
  formularioParaFichaUpsertApi,
} from '@/lib/api/fichaTecnicaMappers';
import type { FichaTecnicaDetailApi } from '@/types/fichaTecnica';

/**
 * Regressão: abrir ficha com embalagens 60/6 e salvar sem editar
 * NÃO pode sobrescrever para 1/1.
 */
function detalheBemCasadoPersistido(): FichaTecnicaDetailApi {
  return {
    produtoId: 'p-bem-casado',
    revisaoAtual: 1,
    custoTotalMateriais: 45.6,
    custoUnitarioProducao: 0.76,
    atualizadoEm: '2026-01-01T00:00:00Z',
    itens: [
      {
        tipoItem: 'INSUMO',
        insumoId: 'i-farinha',
        preparoProdutoId: null,
        nome: 'Farinha de Trigo',
        tipoInsumo: 'INGREDIENTE',
        unidadeMedida: 'G',
        quantidade: 500,
        custoLinha: 2.49,
        ordem: 0,
      },
      {
        tipoItem: 'EMBALAGEM',
        insumoId: 'e-celofane',
        preparoProdutoId: null,
        nome: 'Papel Celofane p/ Bem-Casado',
        tipoInsumo: 'EMBALAGEM',
        unidadeMedida: 'UNIDADE',
        quantidade: 60,
        custoLinha: 8.4,
        ordem: 1,
      },
      {
        tipoItem: 'EMBALAGEM',
        insumoId: 'e-fita',
        preparoProdutoId: null,
        nome: 'Fita de Cetim',
        tipoInsumo: 'EMBALAGEM',
        unidadeMedida: 'UNIDADE',
        quantidade: 6,
        custoLinha: 3.6,
        ordem: 2,
      },
    ],
  };
}

describe('regressão — quantidade de embalagem no modal (GET → form → PUT)', () => {
  it('GET carrega Papel Celofane=60 e Fita=6 (não 1)', () => {
    const { embalagens } = fichaDetailParaFormulario(detalheBemCasadoPersistido());
    expect(embalagens).toHaveLength(2);
    const porId = Object.fromEntries(embalagens.map((e) => [e.ingrediente_id, e.quantidade]));
    expect(porId['e-celofane']).toBe(60);
    expect(porId['e-fita']).toBe(6);
  });

  it('salvar sem editar preserva 60 e 6 no PUT', () => {
    const form = fichaDetailParaFormulario(detalheBemCasadoPersistido());
    const put = formularioParaFichaUpsertApi({
      composicao: form.composicao,
      embalagens: form.embalagens,
    });

    const embalagens = put.itens.filter((i) => i.tipoItem === 'EMBALAGEM');
    expect(embalagens).toHaveLength(2);

    const celofane = embalagens.find((i) => i.insumoId === 'e-celofane');
    const fita = embalagens.find((i) => i.insumoId === 'e-fita');
    expect(celofane?.quantidade).toBe(60);
    expect(fita?.quantidade).toBe(6);
    expect(celofane?.quantidade).not.toBe(1);
    expect(fita?.quantidade).not.toBe(1);
  });
});
