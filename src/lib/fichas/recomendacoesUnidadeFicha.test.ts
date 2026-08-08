import { describe, expect, it } from 'vitest';
import { listarRecomendacoesUnidadeFicha } from '@/lib/fichas/recomendacoesUnidadeFicha';

describe('listarRecomendacoesUnidadeFicha', () => {
  it('não recomenda quando dimensões são compatíveis', () => {
    const r = listarRecomendacoesUnidadeFicha([
      {
        id: '1',
        nome: 'Farinha',
        unidadeBaseCatalogo: 'g',
        unidadeUsoFicha: 'kg',
      },
    ]);
    expect(r).toHaveLength(0);
  });

  it('recomenda mm × un sem bloquear (atenção)', () => {
    const r = listarRecomendacoesUnidadeFicha([
      {
        id: 'e-fita',
        nome: 'Fita de Cetim',
        unidadeBaseCatalogo: 'mm',
        unidadeUsoFicha: 'unidade',
      },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]!.titulo).toMatch(/revisão|Verificar/i);
    expect(r[0]!.mensagem).toMatch(/pode alterar o custo|equivalência/i);
    expect(r[0]!.resolvidaPorEquivalencia).toBe(false);
  });

  it('futuro: equivalência informada suprime recomendação', () => {
    const r = listarRecomendacoesUnidadeFicha([
      {
        id: 'e-fita',
        nome: 'Fita de Cetim',
        unidadeBaseCatalogo: 'mm',
        unidadeUsoFicha: 'unidade',
        equivalenciaInformada: { quantidadeBase: 300, unidadeBase: 'mm' },
      },
    ]);
    expect(r).toHaveLength(0);
  });
});
