import type { ProdutoListItem } from '@/lib/api/productMappers';
import type { DashboardApiResponse, DashboardProdutoResumo } from '@/types/dashboard';
import type { FichaTecnica } from '@/types';
import { calcularCustosUnitariosComerciais } from '@/lib/precificacao/custoUnitarioComercial';
import {
  MARGEM_MINIMA_SAUDAVEL,
  type DashboardHealthView,
  type MargemClassificacao,
  type ProductHealth,
  type ProductHealthInput,
  type ProductHealthReport,
  type ProductHealthStatus,
} from './types';

function num(v: string | number | undefined | null): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function produtoEhProduzido(tipo: string): boolean {
  return tipo === 'unitario' || tipo === 'receita';
}

export function produtoEhPreparo(tipo: string): boolean {
  return tipo === 'preparo';
}

export function produtoEhVendavel(tipo: string): boolean {
  return tipo === 'unitario' || tipo === 'receita' || tipo === 'revenda';
}

function classificarMargem(lucro: number, margem: number, podeCalcular: boolean): MargemClassificacao {
  if (!podeCalcular) return 'INDEFINIDA';
  if (lucro < 0) return 'NEGATIVA';
  if (margem < MARGEM_MINIMA_SAUDAVEL) return 'APERTADA';
  return 'SAUDAVEL';
}

function labelParaStatus(
  status: ProductHealthStatus,
  motivosWarning: string[],
): string {
  if (status === 'CRITICAL') return 'Risco de prejuízo';
  if (motivosWarning.includes('ficha_tecnica_pendente')) return 'Ficha técnica pendente';
  if (motivosWarning.includes('preco_nao_definido')) return 'Preço não definido';
  if (motivosWarning.includes('custo_compra_ausente')) return 'Custo de compra pendente';
  if (motivosWarning.includes('custo_indisponivel')) return 'Custo ainda não calculado';
  if (status === 'WARNING') return 'Informação pendente';
  return 'Pronto para precificação';
}

function calcularIndicadoresFinanceiros(
  precoVenda: number,
  custoProducao: number,
  taxasPercentuais: number,
  taxasFixas: number,
): { lucroPorUnidade: number; margemPercentual: number; podeCalcular: boolean } {
  const podeCalcular = custoProducao > 0 && precoVenda > 0;
  if (!podeCalcular) {
    return { lucroPorUnidade: 0, margemPercentual: 0, podeCalcular: false };
  }
  const valorTaxas = (precoVenda * taxasPercentuais) / 100 + taxasFixas;
  // Alinhado ao backend (PricingSimulationService): sem rateio de custo fixo.
  const lucroPorUnidade = precoVenda - custoProducao - valorTaxas;
  const margemPercentual = (lucroPorUnidade / precoVenda) * 100;
  return { lucroPorUnidade, margemPercentual, podeCalcular: true };
}

/**
 * Serviço central de saúde dos produtos.
 * Toda classificação (risco, lucratividade, prontidão) deve passar por aqui.
 */
export class ProductHealthService {
  /** Avalia um produto a partir de dados já resolvidos. */
  avaliar(input: ProductHealthInput): ProductHealth {
    if (produtoEhPreparo(input.tipo)) {
      const temFichaTecnica = input.temFichaTecnica;
      const custoDisponivel = input.custoProducao > 0;
      const motivosWarning: string[] = [];
      if (!temFichaTecnica) motivosWarning.push('ficha_tecnica_pendente');
      if (!custoDisponivel) motivosWarning.push('custo_indisponivel');
      const status: ProductHealthStatus = motivosWarning.length > 0 ? 'WARNING' : 'POSITIVE';
      return {
        produtoId: input.id,
        nome: input.nome,
        tipo: input.tipo,
        precoVenda: 0,
        custoProducao: input.custoProducao,
        lucroPorUnidade: 0,
        margemPercentual: 0,
        margemClassificacao: 'INDEFINIDA',
        status,
        temFichaTecnica,
        precoDefinido: false,
        custoDisponivel,
        prontoParaPrecificacao: false,
        emRiscoFinanceiro: false,
        podeSerDestaqueLucrativo: false,
        motivosWarning,
        motivosCritical: [],
        labelStatus: !temFichaTecnica
          ? 'Ficha técnica da base para produção pendente'
          : custoDisponivel
            ? 'Base para produção pronta'
            : 'Custo ainda não calculado',
      };
    }

    const produzido = produtoEhProduzido(input.tipo);
    const precoDefinido = input.precoVenda > 0;
    const custoDisponivel = input.custoProducao > 0;
    const temFichaTecnica = produzido ? input.temFichaTecnica : true;

    const { lucroPorUnidade, margemPercentual, podeCalcular } = calcularIndicadoresFinanceiros(
      input.precoVenda,
      input.custoProducao,
      input.taxasPercentuais ?? 0,
      input.taxasFixas ?? 0,
    );

    const motivosWarning: string[] = [];
    const motivosCritical: string[] = [];

    if (produzido && !temFichaTecnica) motivosWarning.push('ficha_tecnica_pendente');
    if (!precoDefinido) motivosWarning.push('preco_nao_definido');
    if (produzido && !custoDisponivel) motivosWarning.push('custo_indisponivel');
    if (!produzido && !custoDisponivel) motivosWarning.push('custo_compra_ausente');

    let statusFinanceiro: 'POSITIVE' | 'CRITICAL' | null = null;
    if (podeCalcular) {
      if (lucroPorUnidade < 0 || margemPercentual < MARGEM_MINIMA_SAUDAVEL) {
        statusFinanceiro = 'CRITICAL';
        if (lucroPorUnidade < 0) motivosCritical.push('lucro_negativo');
        if (margemPercentual < MARGEM_MINIMA_SAUDAVEL) motivosCritical.push('margem_abaixo_limite');
      } else {
        statusFinanceiro = 'POSITIVE';
      }
    }

    let status: ProductHealthStatus;
    if (statusFinanceiro === 'CRITICAL') {
      status = 'CRITICAL';
    } else if (motivosWarning.length > 0) {
      status = 'WARNING';
    } else if (statusFinanceiro === 'POSITIVE') {
      status = 'POSITIVE';
    } else {
      status = 'WARNING';
    }

    const prontoParaPrecificacao =
      status !== 'CRITICAL' && (!produzido || temFichaTecnica) && motivosWarning.length === 0;

    return {
      produtoId: input.id,
      nome: input.nome,
      tipo: input.tipo,
      precoVenda: input.precoVenda,
      custoProducao: input.custoProducao,
      lucroPorUnidade,
      margemPercentual,
      margemClassificacao: classificarMargem(lucroPorUnidade, margemPercentual, podeCalcular),
      status,
      temFichaTecnica,
      precoDefinido,
      custoDisponivel,
      prontoParaPrecificacao,
      emRiscoFinanceiro: status === 'CRITICAL',
      podeSerDestaqueLucrativo: status === 'POSITIVE' && lucroPorUnidade > 0 && podeCalcular,
      motivosWarning,
      motivosCritical,
      labelStatus: labelParaStatus(status, motivosWarning),
    };
  }

  /** Converte resumo da API do dashboard para ProductHealth (mesmos critérios financeiros). */
  fromDashboardApiResumo(
    p: DashboardProdutoResumo,
    extras?: Partial<Pick<ProductHealth, 'tipo' | 'custoProducao' | 'temFichaTecnica'>>,
  ): ProductHealth {
    const lucroPorUnidade = num(p.lucroLiquido);
    const margemPercentual = num(p.margemLiquidaPercentual);
    const precoVenda = num(p.precoVenda);
    const custoProducao = extras?.custoProducao ?? 0;
    const podeCalcular = custoProducao > 0 && precoVenda > 0;

    const motivosCritical: string[] = [];
    if (lucroPorUnidade < 0) motivosCritical.push('lucro_negativo');
    if (margemPercentual < MARGEM_MINIMA_SAUDAVEL) motivosCritical.push('margem_abaixo_limite');

    const status: ProductHealthStatus =
      lucroPorUnidade < 0 || margemPercentual < MARGEM_MINIMA_SAUDAVEL ? 'CRITICAL' : 'POSITIVE';

    return {
      produtoId: p.id,
      nome: p.nome,
      tipo: extras?.tipo ?? '',
      precoVenda,
      custoProducao,
      lucroPorUnidade,
      margemPercentual,
      margemClassificacao: classificarMargem(lucroPorUnidade, margemPercentual, podeCalcular || precoVenda > 0),
      status,
      temFichaTecnica: extras?.temFichaTecnica ?? true,
      precoDefinido: precoVenda > 0,
      custoDisponivel: custoProducao > 0,
      prontoParaPrecificacao: status === 'POSITIVE',
      emRiscoFinanceiro: status === 'CRITICAL',
      podeSerDestaqueLucrativo: status === 'POSITIVE' && lucroPorUnidade > 0,
      motivosWarning: [],
      motivosCritical,
      labelStatus: labelParaStatus(status, []),
    };
  }

  extrairTaxas(produto: ProdutoListItem): { percentuais: number; fixas: number } {
    let percentuais = 0;
    let fixas = 0;
    produto.produtos_taxas?.forEach((t) => {
      const taxa = t.custos_variaveis;
      if (!taxa) return;
      if (taxa.tipo === 'percentual') percentuais += Number(taxa.valor);
      else fixas += Number(taxa.valor);
    });
    return { percentuais, fixas };
  }

  resolverCustoProducao(
    produto: ProdutoListItem,
    fichas: Array<Pick<FichaTecnica, 'produto_id' | 'custo_total' | 'custo_embalagem'>>,
    custoMinutoTrabalho = 0,
  ): number {
    if (produto.tipo === 'revenda') return Number(produto.custo_compra || 0);
    const fichaEmbed = produto.fichas_tecnicas?.[0];
    const fichaLista = fichas.find((f) => f.produto_id === produto.id);
    const ficha = fichaEmbed ?? fichaLista;
    if (!ficha) return 0;

    return calcularCustosUnitariosComerciais({
      produto,
      ficha: {
        custo_total: ficha.custo_total,
        custo_embalagem: 'custo_embalagem' in ficha ? ficha.custo_embalagem : undefined,
        custoUnitarioProducao:
          'custoUnitarioProducao' in ficha ? ficha.custoUnitarioProducao : undefined,
        tempo_producao: produto.tempo_producao,
      },
      custoMinutoTrabalho,
    }).custoDiretoTotal;
  }

  temFichaTecnica(
    produto: ProdutoListItem,
    fichas: Array<Pick<FichaTecnica, 'produto_id'>>,
  ): boolean {
    if (!produtoEhProduzido(produto.tipo)) return false;
    return (
      (produto.fichas_tecnicas?.length ?? 0) > 0 ||
      fichas.some((f) => f.produto_id === produto.id)
    );
  }

  /** Avalia catálogo completo (fallback local e base para enriquecimento). */
  avaliarCatalogo(
    produtos: ProdutoListItem[],
    fichas: Array<Pick<FichaTecnica, 'produto_id' | 'custo_total' | 'custo_embalagem'>>,
    custoMinutoTrabalho = 0,
  ): ProductHealthReport {
    const itens = produtos
      .map((produto) => {
        const taxas = this.extrairTaxas(produto);
        const custoProducao = this.resolverCustoProducao(produto, fichas, custoMinutoTrabalho);
        const temFicha = this.temFichaTecnica(produto, fichas);

        // Produtos produzidos sem custo resolvível ficam fora da análise financeira (como no backend).
        if (produtoEhProduzido(produto.tipo) && custoProducao <= 0) {
          return this.avaliar({
            id: produto.id,
            nome: produto.nome,
            tipo: produto.tipo,
            precoVenda: Number(produto.preco_venda),
            custoProducao: 0,
            temFichaTecnica: temFicha,
            taxasPercentuais: taxas.percentuais,
            taxasFixas: taxas.fixas,
          });
        }

        if (!produtoEhProduzido(produto.tipo) && custoProducao <= 0) {
          return this.avaliar({
            id: produto.id,
            nome: produto.nome,
            tipo: produto.tipo,
            precoVenda: Number(produto.preco_venda),
            custoProducao: 0,
            temFichaTecnica: false,
            taxasPercentuais: taxas.percentuais,
            taxasFixas: taxas.fixas,
          });
        }

        return this.avaliar({
          id: produto.id,
          nome: produto.nome,
          tipo: produto.tipo,
          precoVenda: Number(produto.preco_venda),
          custoProducao,
          temFichaTecnica: temFicha,
          taxasPercentuais: taxas.percentuais,
          taxasFixas: taxas.fixas,
        });
      })
      .filter((item) => produtoEhProduzido(item.tipo) ? item.custoDisponivel || !item.temFichaTecnica || item.precoVenda > 0 : true);

    const analisadosFinanceiramente = itens.filter((i) => i.custoDisponivel && i.precoDefinido);
    const margemMedia =
      analisadosFinanceiramente.length > 0
        ? analisadosFinanceiramente.reduce((acc, i) => acc + i.margemPercentual, 0) /
          analisadosFinanceiramente.length
        : 0;

    const produtosEmRisco = itens
      .filter((i) => i.status === 'CRITICAL')
      .sort((a, b) => a.margemPercentual - b.margemPercentual || a.lucroPorUnidade - b.lucroPorUnidade);

    const produtosMaisLucrativos = itens
      .filter((i) => i.podeSerDestaqueLucrativo)
      .sort((a, b) => b.lucroPorUnidade - a.lucroPorUnidade);

    return {
      itens,
      margemMedia,
      quantidadePositive: itens.filter((i) => i.status === 'POSITIVE').length,
      quantidadeWarning: itens.filter((i) => i.status === 'WARNING').length,
      quantidadeCritical: produtosEmRisco.length,
      produtosMaisLucrativos,
      produtosEmRisco,
    };
  }

  /**
   * Visão consolidada para o Dashboard.
   * Com API: usa listas do backend revalidadas pelo serviço; sem API: relatório local.
   */
  buildDashboardView(
    report: ProductHealthReport,
    dashApi: DashboardApiResponse | null,
    useApiKpi: boolean,
    produtos: ProdutoListItem[],
    fichas: Array<Pick<FichaTecnica, 'produto_id' | 'custo_total'>>,
  ): DashboardHealthView {
    const byId = new Map(report.itens.map((i) => [i.produtoId, i]));

    if (useApiKpi && dashApi) {
      const produtosEmRisco = (dashApi.produtosEmRisco ?? [])
        .map((p) => {
          const local = byId.get(p.id);
          const prod = produtos.find((x) => x.id === p.id);
          const health = this.fromDashboardApiResumo(p, {
            tipo: local?.tipo ?? prod?.tipo,
            custoProducao:
              local?.custoProducao ??
              (prod ? this.resolverCustoProducao(prod, fichas) : 0),
            temFichaTecnica: local?.temFichaTecnica,
          });
          return health.status === 'CRITICAL' ? health : null;
        })
        .filter((h): h is ProductHealth => h !== null);

      const idsEmRisco = new Set(produtosEmRisco.map((p) => p.produtoId));

      const maisLucrativo =
        (dashApi.produtosMaisLucrativos ?? [])
          .map((p) => {
            if (idsEmRisco.has(p.id)) return null;
            const local = byId.get(p.id);
            const health = this.fromDashboardApiResumo(p, {
              tipo: local?.tipo,
              custoProducao: local?.custoProducao,
              temFichaTecnica: local?.temFichaTecnica,
            });
            return health.podeSerDestaqueLucrativo ? health : null;
          })
          .find((h) => h !== null) ?? null;

      return {
        produtosEmRisco,
        maisLucrativo,
        margemMedia: num(dashApi.margemMediaProdutos) || report.margemMedia,
        quantidadeEmRisco: dashApi.quantidadeProdutosEmRisco ?? produtosEmRisco.length,
      };
    }

    return {
      produtosEmRisco: report.produtosEmRisco,
      maisLucrativo: report.produtosMaisLucrativos[0] ?? null,
      margemMedia: report.margemMedia,
      quantidadeEmRisco: report.quantidadeCritical,
    };
  }

  /** Mapa id → saúde para telas de listagem (Produtos, etc.). */
  mapaPorProdutoId(report: ProductHealthReport): Map<string, ProductHealth> {
    return new Map(report.itens.map((i) => [i.produtoId, i]));
  }
}

export const productHealthService = new ProductHealthService();
