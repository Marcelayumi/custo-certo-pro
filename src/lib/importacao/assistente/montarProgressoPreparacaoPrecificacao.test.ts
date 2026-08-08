import { describe, expect, it } from 'vitest';
import {
  custosFixosEstaoConfigurados,
  maoDeObraEstaConfigurada,
  montarProgressoPreparacaoPrecificacao,
  proLaboreEstaConfigurado,
  tempoPreparoEstaConfigurado,
} from '@/lib/importacao/assistente/montarProgressoPreparacaoPrecificacao';
import type { ProdutoListItem } from '@/lib/api/productMappers';

function produto(partial: Partial<ProdutoListItem> & { id: string; nome: string }): ProdutoListItem {
  return {
    tipo: 'receita',
    categoria: 'doce',
    preco_venda: 10,
    tempo_producao: 0,
    ativo: true,
    ...partial,
  } as ProdutoListItem;
}

describe('montarProgressoPreparacaoPrecificacao', () => {
  it('Cenário A: sem nenhuma configuração → 0 de 4', () => {
    const progresso = montarProgressoPreparacaoPrecificacao({
      salarioProducao: 0,
      diasProducaoMes: 0,
      horasProducaoDia: 0,
      proLabore: 0,
      totalCustosFixos: 0,
      qtdCustosFixosAtivos: 0,
      produtos: [produto({ id: 'p1', nome: 'Bolo', tempo_producao: 0 })],
    });
    expect(progresso.concluidas).toBe(0);
    expect(progresso.total).toBe(4);
    expect(progresso.completo).toBe(false);
    expect(progresso.proximaId).toBe('mao-obra');
  });

  it('Cenário B: após configurar só mão de obra → pró-labore permanece pendente', () => {
    const progresso = montarProgressoPreparacaoPrecificacao({
      salarioProducao: 2500,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
      proLabore: 0,
      totalCustosFixos: 0,
      qtdCustosFixosAtivos: 0,
      produtos: [produto({ id: 'p1', nome: 'Bolo', tempo_producao: 0 })],
    });
    expect(maoDeObraEstaConfigurada({
      salarioProducao: 2500,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    })).toBe(true);
    expect(proLaboreEstaConfigurado(0)).toBe(false);
    expect(progresso.concluidas).toBe(1);
    expect(progresso.itens.find((i) => i.id === 'mao-obra')?.concluido).toBe(true);
    expect(progresso.itens.find((i) => i.id === 'pro-labore')?.concluido).toBe(false);
    expect(progresso.proximaId).toBe('custos-fixos');
  });

  it('Cenário C/D: progresso reconstruído só com dados persistidos (campos independentes)', () => {
    const progresso = montarProgressoPreparacaoPrecificacao({
      salarioProducao: 2000,
      diasProducaoMes: 20,
      horasProducaoDia: 6,
      proLabore: 1600,
      totalCustosFixos: 800,
      qtdCustosFixosAtivos: 2,
      produtos: [produto({ id: 'p1', nome: 'Bolo', tempo_producao: 0 })],
    });
    expect(progresso.itens.find((i) => i.id === 'mao-obra')?.concluido).toBe(true);
    expect(progresso.itens.find((i) => i.id === 'custos-fixos')?.concluido).toBe(true);
    expect(progresso.itens.find((i) => i.id === 'pro-labore')?.concluido).toBe(true);
    expect(progresso.itens.find((i) => i.id === 'tempo-preparo')?.concluido).toBe(false);
    expect(progresso.concluidas).toBe(3);
    expect(progresso.proximaId).toBe('tempo-preparo');
  });

  it('Cenário E: 4 de 4 → completo', () => {
    const progresso = montarProgressoPreparacaoPrecificacao({
      salarioProducao: 3000,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
      proLabore: 1600,
      totalCustosFixos: 1200,
      qtdCustosFixosAtivos: 1,
      produtos: [produto({ id: 'p1', nome: 'Bolo', tempo_producao: 45 })],
    });
    expect(progresso.completo).toBe(true);
    expect(progresso.concluidas).toBe(4);
    expect(progresso.proximaId).toBeNull();
  });

  it('Cenário 5/9: proprietário pode ter pró-labore e mão de obra ao mesmo tempo', () => {
    expect(maoDeObraEstaConfigurada({
      salarioProducao: 3000,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    })).toBe(true);
    expect(proLaboreEstaConfigurado(1600)).toBe(true);
  });

  it('não marca custos fixos sem valor real', () => {
    expect(
      custosFixosEstaoConfigurados({ totalCustosFixos: 0, qtdCustosFixosAtivos: 0 }),
    ).toBe(false);
    expect(
      custosFixosEstaoConfigurados({ totalCustosFixos: 500, qtdCustosFixosAtivos: 1 }),
    ).toBe(true);
  });

  it('tempo de preparo: só conclui quando nenhuma receita vendável fica sem tempo', () => {
    expect(
      tempoPreparoEstaConfigurado([
        produto({ id: '1', nome: 'A', tempo_producao: 30 }),
        produto({ id: '2', nome: 'B', tempo_producao: 0, tipo: 'revenda' as never }),
      ]),
    ).toBe(true);
    expect(
      tempoPreparoEstaConfigurado([produto({ id: '1', nome: 'A', tempo_producao: 0 })]),
    ).toBe(false);
  });
});
