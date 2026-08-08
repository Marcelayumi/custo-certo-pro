import { describe, expect, it } from 'vitest';
import { PALAVRAS_EMBALAGEM_SUGERIDAS } from '@/lib/importacao/embalagens/preferenciaPalavrasEmbalagem';
import { montarResumoAcoesCorrecoes } from '@/lib/importacao/correcoesInteligentes/apresentacaoCorrecoesUi';
import type { CorrecaoInteligente } from '@/lib/importacao/correcoesInteligentes/tiposCorrecoes';
import {
  baixarPlanilhaModeloFichasTecnicas,
  baixarPlanilhaModeloInsumos,
} from '@/lib/importacao/modeloPlanilha';

describe('homologação Central — embalagens e modelos', () => {
  it('lista de embalagens foi ampliada com termos comuns', () => {
    expect(PALAVRAS_EMBALAGEM_SUGERIDAS).toEqual(
      expect.arrayContaining([
        'Tampa PET',
        'Tampa Rosca',
        'Pote Kraft',
        'Caixa Delivery',
        'Forma Alumínio',
        'Copo 300 ml',
        'Papel Manteiga',
        'Filme PVC',
        'Marmita',
      ]),
    );
    expect(PALAVRAS_EMBALAGEM_SUGERIDAS.length).toBeGreaterThan(30);
  });

  it('downloads dos dois modelos estão exportados', () => {
    expect(typeof baixarPlanilhaModeloInsumos).toBe('function');
    expect(typeof baixarPlanilhaModeloFichasTecnicas).toBe('function');
  });
});

describe('homologação Central — resumo de ações nas correções', () => {
  it('monta resumo com unidades e ingredientes', () => {
    const correcoes: CorrecaoInteligente[] = [
      {
        id: '1',
        tipo: 'unidade-escolha',
        titulo: 'Unidade',
        valorOriginal: 'x',
        valorCorrigidoExibicao: '',
        confianca: 'baixa',
        estado: 'pendente',
        patches: [],
        detalhe: { ingrediente: 'Farinha', indiceLinha: 0 },
      },
      {
        id: '2',
        tipo: 'unidade-escolha',
        titulo: 'Unidade',
        valorOriginal: 'y',
        valorCorrigidoExibicao: '',
        confianca: 'baixa',
        estado: 'pendente',
        patches: [],
        detalhe: { ingrediente: 'Açúcar', indiceLinha: 1 },
      },
      {
        id: '3',
        tipo: 'quantidade-invalida',
        titulo: 'Qtd',
        valorOriginal: 'abc',
        valorCorrigidoExibicao: '',
        confianca: 'baixa',
        estado: 'pendente',
        patches: [],
        detalhe: { ingrediente: 'Farinha', indiceLinha: 0 },
      },
    ];
    const resumo = montarResumoAcoesCorrecoes(correcoes);
    expect(resumo.totalAcoes).toBe(3);
    expect(resumo.unidades).toBe(2);
    expect(resumo.quantidades).toBe(1);
    expect(resumo.ingredientesAfetados).toBe(2);
  });
});
