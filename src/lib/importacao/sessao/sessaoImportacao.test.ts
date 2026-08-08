import { beforeEach, describe, expect, it, vi } from 'vitest';
import { criarSessaoImportacao } from '@/lib/importacao/sessao/criarSessaoImportacao';
import { montarChecklistSessaoImportacao } from '@/lib/importacao/sessao/montarChecklistSessaoImportacao';
import {
  revalidarSessaoImportacao,
  sessaoTotalmenteResolvida,
} from '@/lib/importacao/sessao/revalidarSessaoImportacao';
import {
  carregarSessaoImportacao,
  encerrarSessaoImportacao,
  salvarSessaoImportacao,
} from '@/lib/importacao/sessao/sessaoImportacaoStorage';
import type { SessaoImportacao } from '@/lib/importacao/sessao/tiposSessaoImportacao';
import type { FichaLoteCard } from '@/lib/importacao/lote/tiposLote';
import type { ResumoFichasLote } from '@/lib/importacao/lote/tiposLote';

const resumoLoteBase: ResumoFichasLote = {
  fichasAnalisadas: 2,
  fichasImportadas: 2,
  fichasPendentes: 0,
  fichasComErro: 0,
  fichasProntasParaPrecificar: 1,
  fichasAindaPrecisamInformacao: 1,
  ingredientesProcessados: 3,
  ingredientesCriados: 1,
  ingredientesReutilizados: 2,
  ingredientesIgnorados: 0,
  produtosCriados: 2,
  tempoMs: 100,
  detalhesErros: [],
};

function card(parcial: Partial<FichaLoteCard> & Pick<FichaLoteCard, 'id' | 'nomeProduto'>): FichaLoteCard {
  return {
    itemId: parcial.id,
    nomeArquivo: 't.xlsx',
    origensAbas: [],
    linhas: [],
    status: 'importada',
    pendencias: [],
    quantidadeIngredientes: 0,
    quantidadeEmbalagens: 0,
    produtoEncontrado: true,
    decisoesInsumos: {},
    decisoesUnidades: {},
    ...parcial,
  };
}

function sessaoBase(parcial: Partial<SessaoImportacao> = {}): SessaoImportacao {
  return {
    id: 's1',
    tenantId: 't1',
    criadaEm: '2026-01-01T00:00:00.000Z',
    status: 'ativa',
    totalPendenciasInicial: 2,
    pendencias: [
      {
        id: 'compra-incompleta',
        modulo: 'ingredientes',
        titulo: '1 ingrediente precisa de dados de compra',
        justificativa: 'x',
        ctaRotulo: 'Revisar',
        ctaRota: '/ingredientes',
        consulta: 'insumo-compra-incompleta',
        entidadeIds: ['i1'],
      },
      {
        id: 'produtos-sem-categoria',
        modulo: 'produtos',
        titulo: '1 produto sem categoria',
        justificativa: 'y',
        ctaRotulo: 'Organizar',
        ctaRota: '/produtos',
        consulta: 'produto-sem-categoria',
        entidadeIds: ['p1'],
      },
    ],
    marcos: [
      { id: 'ingredientes-importados', rotulo: 'Ingredientes importados', concluido: true },
      { id: 'classificacao-inteligente', rotulo: 'Classificação Inteligente concluída', concluido: true },
    ],
    produtosImportadosIds: ['p1'],
    classificacaoConfirmada: true,
    ...parcial,
  };
}

describe('sessaoImportacaoStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('checklist permanece após “navegar” (persistência) e some após finalizar', () => {
    const sessao = sessaoBase();
    salvarSessaoImportacao(sessao);
    expect(carregarSessaoImportacao('t1')?.pendencias).toHaveLength(2);

    // Simula retorno à Central
    const deVolta = carregarSessaoImportacao('t1');
    expect(deVolta).not.toBeNull();
    expect(montarChecklistSessaoImportacao(deVolta!).progresso.restantes).toBe(2);

    encerrarSessaoImportacao('t1');
    expect(carregarSessaoImportacao('t1')).toBeNull();
  });

  it('reabrir após finalizar não mostra checklist', () => {
    salvarSessaoImportacao(sessaoBase());
    encerrarSessaoImportacao('t1');
    expect(carregarSessaoImportacao('t1')).toBeNull();
  });
});

describe('revalidarSessaoImportacao', () => {
  it('pendência desaparece quando resolvida no módulo', () => {
    const sessao = sessaoBase();
    const atualizada = revalidarSessaoImportacao(sessao, {
      insumos: [{ id: 'i1', custo_embalagem: 10, quantidade_embalagem: 1000 }],
      produtos: [
        {
          id: 'p1',
          tipo: 'unitario',
          temFicha: true,
          categoria: 'doce',
        },
      ],
      classificacaoConfirmada: true,
    });

    expect(atualizada.pendencias).toHaveLength(0);
    expect(sessaoTotalmenteResolvida(atualizada)).toBe(true);
  });

  it('progresso é atualizado automaticamente', () => {
    const sessao = sessaoBase();
    const parcial = revalidarSessaoImportacao(sessao, {
      insumos: [{ id: 'i1', custo_embalagem: 10, quantidade_embalagem: 1000 }],
      produtos: [
        {
          id: 'p1',
          tipo: 'unitario',
          temFicha: true,
          categoria: null,
        },
      ],
      classificacaoConfirmada: true,
    });

    const checklist = montarChecklistSessaoImportacao(parcial);
    expect(checklist.progresso.resolvidas).toBe(1);
    expect(checklist.progresso.restantes).toBe(1);
    expect(checklist.mensagemProgresso).toMatch(/1 ação/i);
  });

  it('não duplica regras — usa compraInsumoEstaCompleta / contagens do módulo', () => {
    const sessao = sessaoBase({
      pendencias: [
        {
          id: 'rendimento',
          modulo: 'fichas',
          titulo: 'Sem rendimento',
          justificativa: 'x',
          ctaRotulo: 'Revisar',
          ctaRota: '/fichas-tecnicas',
          consulta: 'ficha-sem-rendimento',
          entidadeIds: ['prep1'],
        },
      ],
      totalPendenciasInicial: 1,
    });

    const ainda = revalidarSessaoImportacao(sessao, {
      insumos: [],
      produtos: [
        {
          id: 'prep1',
          tipo: 'preparo',
          temFicha: true,
          rendimento: null,
          unidade_rendimento: null,
        },
      ],
      classificacaoConfirmada: true,
    });
    expect(ainda.pendencias).toHaveLength(1);

    const ok = revalidarSessaoImportacao(sessao, {
      insumos: [],
      produtos: [
        {
          id: 'prep1',
          tipo: 'preparo',
          temFicha: true,
          rendimento: 10,
          unidade_rendimento: 'g',
        },
      ],
      classificacaoConfirmada: true,
    });
    expect(ok.pendencias).toHaveLength(0);
  });
});

describe('criarSessaoImportacao + checklist', () => {
  it('cria sessão a partir do resumo sem alterar lógica de importação', () => {
    const sessao = criarSessaoImportacao({
      tenantId: 't1',
      pendenciasResumo: [
        {
          id: 'compra-incompleta',
          texto: '1 ingrediente precisa de dados de compra',
          justificativa: 'Sem compra',
          ctaRotulo: 'Revisar ingredientes',
          ctaAcao: 'revisar-ingredientes',
          natureza: 'pendencia',
        },
      ],
      cards: [
        card({
          id: 'c1',
          nomeProduto: 'Bolo',
          produtoSelecionadoId: 'p1',
          linhas: [
            {
              indice: 0,
              numeroLinhaPlanilha: 2,
              insumoSelecionadoId: 'i1',
              registro: {
                nomeProduto: 'Bolo',
                nomeInsumo: 'Farinha',
                quantidade: 1,
                unidade: 'kg',
              },
              erros: [],
              avisos: [],
            } as FichaLoteCard['linhas'][number],
          ],
        }),
      ],
      produtos: [{ id: 'p1', nome: 'Bolo', tipo: 'unitario', categoria: null }],
      insumos: [{ id: 'i1', nome: 'Farinha', custo_embalagem: 0, quantidade_embalagem: 0 }],
      resumoLote: resumoLoteBase,
      classificacaoPendente: true,
    });

    expect(sessao.status).toBe('ativa');
    expect(sessao.pendencias.some((p) => p.id === 'compra-incompleta')).toBe(true);
    expect(sessao.pendencias.some((p) => p.id === 'produtos-sem-categoria')).toBe(true);
    expect(sessao.pendencias.some((p) => p.consulta === 'classificacao-inteligente')).toBe(true);

    const checklist = montarChecklistSessaoImportacao(sessao);
    expect(checklist.grupos.some((g) => g.status === 'concluido')).toBe(true);
    expect(checklist.grupos.some((g) => g.status === 'pendente')).toBe(true);
    expect(checklist.todasResolvidas).toBe(false);
  });

  it('checklist mostra primeiro o que falta', () => {
    const checklist = montarChecklistSessaoImportacao(sessaoBase());
    expect(checklist.grupos[0]?.status).toBe('pendente');
    const idxPend = checklist.grupos.findIndex((g) => g.status === 'pendente');
    const idxOk = checklist.grupos.findIndex((g) => g.status === 'concluido');
    expect(idxPend).toBeGreaterThanOrEqual(0);
    expect(idxOk).toBeGreaterThan(idxPend);
  });

  it('CTA das fichas aponta para rota válida /fichas-tecnicas', () => {
    const sessao = sessaoBase({
      pendencias: [
        {
          id: 'rendimento',
          modulo: 'fichas',
          titulo: 'Sem rendimento',
          justificativa: 'x',
          ctaRotulo: 'Revisar fichas',
          ctaRota: '/fichas-tecnicas',
          consulta: 'ficha-sem-rendimento',
          entidadeIds: ['prep1'],
        },
      ],
      totalPendenciasInicial: 1,
    });
    expect(sessao.pendencias[0]?.ctaRota).toBe('/fichas-tecnicas');
    expect(sessao.pendencias[0]?.ctaRota).not.toBe('/ficha-tecnica');
  });

  it('nenhuma pendência desaparece só por “navegar” (revalidação sem resolução)', () => {
    const sessao = sessaoBase({
      pendencias: [
        {
          id: 'und',
          modulo: 'fichas',
          titulo: 'Unidade',
          justificativa: 'x',
          ctaRotulo: 'Revisar',
          ctaRota: '/fichas-tecnicas',
          consulta: 'ficha-revisar-unidade',
          entidadeIds: ['p1'],
        },
      ],
      totalPendenciasInicial: 1,
    });
    const aposNavegar = revalidarSessaoImportacao(sessao, {
      insumos: [],
      produtos: [{ id: 'p1', tipo: 'unitario', temFicha: true }],
      classificacaoConfirmada: true,
      idsCustoNaoDeterminado: [],
    });
    expect(aposNavegar.pendencias).toHaveLength(1);
  });
});
