import { describe, expect, it, beforeEach, vi } from 'vitest';
import type { ProductHealth } from '@/lib/productHealth';
import {
  calcularIdsAfetadosEvento,
  calcularPercentualAlteracao,
  construirAlertaImpactoPrecificacao,
  listarHistoricoRegistrosImpacto,
  marcarProdutoImpactoRevisado,
  registrarEventoImpactoPrecificacao,
  type RegistroImpactoPrecificacao,
  type SnapshotProdutoImpacto,
} from '@/lib/precificacao/eventosImpactoPrecificacao';

const TENANT = 'tenant-teste';

function snapshot(
  id: string,
  nome: string,
  custo: number,
  margem = 30,
): SnapshotProdutoImpacto {
  return {
    produtoId: id,
    nome,
    custoProducao: custo,
    margemPercentual: margem,
    precoVenda: 10,
  };
}

function saude(id: string, nome: string, custo: number, margem = 30): ProductHealth {
  return {
    produtoId: id,
    nome,
    tipo: 'unitario',
    custoProducao: custo,
    margemPercentual: margem,
    precoVenda: 10,
    custoDisponivel: true,
    semFicha: false,
    semPreco: false,
    emRisco: false,
    prejuizo: false,
    margemBaixa: false,
  } as ProductHealth;
}

describe('eventosImpactoPrecificacao', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('dispatchEvent', vi.fn());
  });

  it('registra impacto com percentual de alteração', () => {
    const evento = registrarEventoImpactoPrecificacao({
      tenantId: TENANT,
      tipo: 'ingrediente',
      origemRotulo: 'Farinha de Trigo',
      origemEntidadeId: 'ins-1',
      valorAnterior: 18,
      valorNovo: 22,
      snapshotsAntes: {
        p1: snapshot('p1', 'Pão Francês', 2),
        p2: snapshot('p2', 'Sonho', 2.5),
      },
    });

    expect(evento.status).toBe('pendente');
    expect(evento.percentualAlteracao).toBeCloseTo(22.222, 2);
    expect(evento.origemEntidadeId).toBe('ins-1');
  });

  it('calcularPercentualAlteracao retorna null para valor anterior zero', () => {
    expect(calcularPercentualAlteracao(0, 10)).toBeNull();
  });

  it('congela produtos afetados e monta alerta prioritário', () => {
    registrarEventoImpactoPrecificacao({
      tenantId: TENANT,
      tipo: 'ingrediente',
      origemRotulo: 'Farinha de Trigo',
      valorAnterior: 18,
      valorNovo: 22,
      snapshotsAntes: {
        p1: snapshot('p1', 'Pão Francês', 2),
        p2: snapshot('p2', 'Sonho', 2.5),
        p3: snapshot('p3', 'Bolo Simples', 3),
      },
      produtoIdsDiretos: ['p1', 'p3'],
    });

    const saudeMap = new Map<string, ProductHealth>([
      ['p1', saude('p1', 'Pão Francês', 2.4)],
      ['p2', saude('p2', 'Sonho', 2.5)],
      ['p3', saude('p3', 'Bolo Simples', 3.2)],
    ]);

    const alerta = construirAlertaImpactoPrecificacao({
      tenantId: TENANT,
      saudePorProduto: saudeMap,
    });

    expect(alerta).not.toBeNull();
    expect(alerta?.titulo).toBe('Impacto detectado');
    expect(alerta?.mensagemPrincipal).toContain('Farinha de Trigo');
    expect(alerta?.mensagemPrincipal).toContain('impactou');
    expect(alerta?.produtosAfetadosTotal).toBe(2);
    expect(alerta?.produtoIdsAfetados).toEqual(expect.arrayContaining(['p1', 'p3']));
    expect(alerta?.modo).toBe('alerta');
  });

  it('ignora produtos sem dependência direta do insumo alterado', () => {
    const evento = registrarEventoImpactoPrecificacao({
      tenantId: TENANT,
      tipo: 'ingrediente',
      origemRotulo: 'Aveia',
      origemEntidadeId: 'ins-aveia',
      valorAnterior: 5,
      valorNovo: 8,
      snapshotsAntes: {
        granola: snapshot('granola', 'Granola', 4),
        bolo: snapshot('bolo', 'Bolo', 6),
      },
      produtoIdsDiretos: ['granola'],
    });

    const saudeMap = new Map<string, ProductHealth>([
      ['granola', saude('granola', 'Granola', 4.8)],
      ['bolo', saude('bolo', 'Bolo', 6.5)],
    ]);

    expect(calcularIdsAfetadosEvento(evento, saudeMap)).toEqual(['granola']);
  });

  it('ignora eventos de tempo de produção ao calcular afetados', () => {
    const evento = registrarEventoImpactoPrecificacao({
      tenantId: TENANT,
      tipo: 'tempo-producao',
      origemRotulo: '"Açaí 500 ml"',
      valorAnterior: 0,
      valorNovo: 15,
      snapshotsAntes: {
        p1: snapshot('p1', 'Açaí 500 ml', 2),
        p2: snapshot('p2', 'Sonho', 2.5),
      },
      produtoIdsDiretos: ['p1'],
    });

    const saudeMap = new Map<string, ProductHealth>([
      ['p1', saude('p1', 'Açaí 500 ml', 2.4)],
      ['p2', saude('p2', 'Sonho', 2.5)],
    ]);

    expect(calcularIdsAfetadosEvento(evento, saudeMap)).toEqual([]);
  });

  it('atualiza progresso e resolve registro quando todos revisados', () => {
    registrarEventoImpactoPrecificacao({
      tenantId: TENANT,
      tipo: 'ingrediente',
      origemRotulo: 'Farinha de Trigo',
      valorAnterior: 18,
      valorNovo: 22,
      snapshotsAntes: {
        p1: snapshot('p1', 'Pão Francês', 2),
        p2: snapshot('p2', 'Sonho', 2.5),
      },
      produtoIdsDiretos: ['p1', 'p2'],
    });

    const saudeMap = new Map<string, ProductHealth>([
      ['p1', saude('p1', 'Pão Francês', 2.4)],
      ['p2', saude('p2', 'Sonho', 2.8)],
    ]);

    construirAlertaImpactoPrecificacao({ tenantId: TENANT, saudePorProduto: saudeMap });

    marcarProdutoImpactoRevisado(TENANT, 'p1');
    const parcial = construirAlertaImpactoPrecificacao({
      tenantId: TENANT,
      saudePorProduto: saudeMap,
    });

    expect(parcial?.modo).toBe('progresso');
    expect(parcial?.textoProgresso).toBe('1 pendente');
    expect(parcial?.produtosPendentesRevisao).toBe(1);

    marcarProdutoImpactoRevisado(TENANT, 'p2');
    const resolvido = construirAlertaImpactoPrecificacao({
      tenantId: TENANT,
      saudePorProduto: saudeMap,
    });

    expect(resolvido).toBeNull();

    const historico = listarHistoricoRegistrosImpacto(TENANT);
    expect(historico).toHaveLength(1);
    expect(historico[0].status).toBe('resolvido');
    expect(historico[0].resolvidoEm).toBeTypeOf('number');
    expect(historico[0].produtosRevisados).toEqual(expect.arrayContaining(['p1', 'p2']));
  });

  it('mantém histórico resolvido para evoluções futuras', () => {
    const evento = registrarEventoImpactoPrecificacao({
      tenantId: TENANT,
      tipo: 'ingrediente',
      origemRotulo: 'Açúcar',
      valorAnterior: 5,
      valorNovo: 6,
      snapshotsAntes: { p1: snapshot('p1', 'Bolo', 4) },
      produtoIdsDiretos: ['p1'],
    });

    const registros = listarHistoricoRegistrosImpacto(TENANT);
    expect(registros[0].id).toBe(evento.id);

    marcarProdutoImpactoRevisado(TENANT, 'p1');
    construirAlertaImpactoPrecificacao({
      tenantId: TENANT,
      saudePorProduto: new Map([['p1', saude('p1', 'Bolo', 4.2)]]),
    });

    const aposResolucao = listarHistoricoRegistrosImpacto(TENANT) as RegistroImpactoPrecificacao[];
    expect(aposResolucao).toHaveLength(1);
    expect(aposResolucao[0].status).toBe('resolvido');
    expect(aposResolucao[0].produtosImpactados?.length).toBeGreaterThan(0);
  });
});
