import { describe, expect, it, vi } from 'vitest';
import { CAMPOS_INSUMO } from '@/lib/importacao/tipos/insumos';
import { prepararImportacaoInsumos } from '@/lib/importacao/prepararImportacaoInsumos';
import {
  construirPreVisualizacaoInsumos,
  linhaInsumoPodeImportarAposPreparar,
  linhaInsumoPodePreparar,
} from '@/lib/importacao/validarInsumos';

describe('prepararImportacaoInsumos', () => {
  it('reutiliza existentes e cria apenas os novos', async () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        { Nome: 'Farinha de Trigo', Preço: '10', Quantidade: '1000', Unidade: 'g' },
        { Nome: 'Cacau Alcalino', Preço: '40', Quantidade: '500', Unidade: 'g' },
      ],
      mapeamento: {
        Nome: CAMPOS_INSUMO.nome,
        Preço: CAMPOS_INSUMO.preco,
        Quantidade: CAMPOS_INSUMO.quantidade,
        Unidade: CAMPOS_INSUMO.unidade,
      },
      existentes: [{ id: 'exist-1', nome: 'Farinha de Trigo', categoria: 'ingrediente' }],
    });

    expect(linhaInsumoPodePreparar(linhas[0])).toBe(true);
    expect(linhaInsumoPodePreparar(linhas[1])).toBe(true);
    expect(linhaInsumoPodeImportarAposPreparar(linhas[0])).toBe(false);

    const criar = vi.fn(async () => ({}));
    const atualizar = vi.fn(async () => ({}));

    const { linhas: prep, resumo } = await prepararImportacaoInsumos({
      linhas,
      persistencia: { criar, atualizar },
    });

    expect(atualizar).toHaveBeenCalledTimes(1);
    expect(criar).toHaveBeenCalledTimes(1);
    expect(resumo.atualizados).toBe(1);
    expect(resumo.criados).toBe(1);
    expect(prep.every((l) => l.status === 'ok' && l.preparadoNaImportacao)).toBe(true);
    expect(linhaInsumoPodeImportarAposPreparar(prep[0])).toBe(true);
  });
});
