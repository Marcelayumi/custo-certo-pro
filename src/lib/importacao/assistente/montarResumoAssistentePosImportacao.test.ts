import { describe, expect, it } from 'vitest';
import { montarResumoAssistentePosImportacao } from './montarResumoAssistentePosImportacao';
import type { FichaLoteCard, LinhaFichaLote } from '@/lib/importacao/lote/tiposLote';

const mapeamento = {
  Produto: 'produto',
  Ingrediente: 'ingrediente',
  Quantidade: 'quantidade',
  Unidade: 'unidade',
};

function cardBase(overrides: Partial<FichaLoteCard> = {}): FichaLoteCard {
  return {
    id: '1',
    itemId: 'bolo',
    nomeProduto: 'Bolo',
    nomeArquivo: 'bolo.xlsx',
    origensAbas: [],
    linhas: [] as LinhaFichaLote[],
    status: 'pendente',
    pendencias: [],
    quantidadeIngredientes: 1,
    produtoEncontrado: true,
    decisoesInsumos: {},
    decisoesUnidades: {},
    decisaoProdutoAusente: 'criar',
    ...overrides,
  };
}

describe('montarResumoAssistentePosImportacao', () => {
  it('coloca rendimento e unidade incompatível em Pendências com CTA', () => {
    const resumo = montarResumoAssistentePosImportacao({
      mapeamento,
      cards: [
        cardBase({
          id: 'a',
          nomeProduto: 'Bem-casado',
          pendencias: [
            { tipo: 'rendimento-ausente', mensagem: 'Informe o rendimento' },
            {
              tipo: 'unidade-incompativel',
              nomeItem: 'Fita de Cetim',
              unidadeUso: 'm',
              unidadeCatalogo: 'un',
              mensagem: 'dimensão',
            },
          ],
        }),
      ],
    });

    expect(resumo.pendencias.every((p) => !!p.ctaRotulo && !!p.justificativa)).toBe(true);
    expect(resumo.pendencias.map((p) => p.id)).toContain('rendimento-ausente');
    expect(
      resumo.pendencias.some((p) => p.id.startsWith('unidade-incompativel:')),
    ).toBe(true);
    const und = resumo.pendencias.find((p) => p.id.startsWith('unidade-incompativel:'));
    expect(und?.texto).toMatch(/inconsistência de unidade/i);
    expect(und?.justificativa).toMatch(/custo ficará pendente/i);
    expect(und?.ctaRotulo).toBe('Revisar agora');
  });

  it('inclui detalhesErros como pendências (não isolados) e sem duplicidade de id', () => {
    const resumo = montarResumoAssistentePosImportacao({
      mapeamento,
      cards: [
        cardBase({
          id: '1',
          nomeProduto: 'Cupcake de Ninho',
          pendencias: [{ tipo: 'rendimento-ausente', mensagem: 'x' }],
        }),
      ],
      detalhesErros: [
        {
          nome: 'Cupcake de Ninho',
          mensagem:
            'possui divergência entre embalagens importadas e revisadas.',
        },
      ],
    });

    expect(resumo.pendencias.some((p) => p.id.startsWith('erro-lote:'))).toBe(true);
    const erro = resumo.pendencias.find((p) => p.id.startsWith('erro-lote:'));
    expect(erro?.ctaRotulo).toBe('Abrir ficha');
    expect(erro?.justificativa).toMatch(/divergência/i);
    const ids = resumo.pendencias.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('toda pendência possui CTA e pode gerar conquistas sem duplicidade', () => {
    const resumo = montarResumoAssistentePosImportacao({
      mapeamento,
      cards: [
        cardBase({
          pendencias: [
            { tipo: 'insumo-inexistente', nome: 'Farinha' },
            { tipo: 'campo-obrigatorio', mensagem: 'Produto obrigatório' },
          ],
        }),
      ],
    });
    for (const p of [...resumo.pendencias, ...resumo.recomendacoes]) {
      expect(p.ctaRotulo.length).toBeGreaterThan(0);
      expect(p.justificativa.length).toBeGreaterThan(0);
    }
    const ids = resumo.conquistas.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(resumo.conquistas.length).toBeLessThanOrEqual(4);
  });

  it('gera conquista quando todos os ingredientes foram reconhecidos', () => {
    const resumo = montarResumoAssistentePosImportacao({
      mapeamento,
      cards: [cardBase({ status: 'pronta', pendencias: [] })],
    });
    expect(
      resumo.conquistas.some((c) => c.id === 'ingredientes-reconhecidos'),
    ).toBe(true);
  });
});
