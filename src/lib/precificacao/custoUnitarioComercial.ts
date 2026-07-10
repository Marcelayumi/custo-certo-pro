import { custoUnitarioDaFicha } from '@/lib/api/fichaTecnicaMappers';
import type { CustoFixoLegado } from '@/lib/api/custoMappers';
import type { Produto } from '@/types';

/**
 * Regras de custo unitário comercial (precificação):
 *
 * 1. Custos DIRETOS da receita (ingredientes, embalagem legada, mão de obra)
 *    são divididos pelo rendimento do produto → custo por unidade comercial.
 *
 * 2. Custo FIXO rateado incide por unidade VENDIDA no mês:
 *    totalCustosFixosEfetivos ÷ volumeMensalEstimado.
 *    Não divide pelo rendimento — cada brigadeiro vendido absorve a mesma
 *    parcela, desde que o volume mensal informado seja em unidades comerciais
 *    (ex.: 400 brigadeiros, não 20 receitas).
 */

export type FichaCustoPrecificacao = {
  custo_total?: number | string | null;
  custo_embalagem?: number | string | null;
  custoUnitarioProducao?: number | string | null;
  produtos?: { tempo_producao?: number | null };
  tempo_producao?: number | null;
};

export type CustosUnitariosComerciais = {
  rendimentoComercial: number;
  ingredientes: number;
  embalagem: number;
  maoDeObra: number;
  custoDiretoTotal: number;
};

function n(v: string | number | null | undefined): number {
  if (v === null || v === undefined) return 0;
  const x = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(x) ? x : 0;
}

/** Rendimento comercial do produto (mínimo 1). */
export function rendimentoComercial(produto: Pick<Produto, 'rendimento'> | undefined): number {
  return Math.max(1, n(produto?.rendimento) || 1);
}

/** Total efetivo de custos fixos (considera compartilhamento quando trabalha em casa). */
export function totalCustosFixosEfetivo(
  custosFixos: CustoFixoLegado[],
  trabalhaEmCasa: boolean,
): number {
  return custosFixos
    .filter((c) => c.ativo)
    .reduce((acc, c) => {
      const valor = n(c.valor);
      const percentual =
        trabalhaEmCasa && c.compartilhado ? n(c.percentual_negocio ?? 100) / 100 : 1;
      return acc + valor * percentual;
    }, 0);
}

/** Custo fixo rateado por unidade comercial vendida no mês. */
export function custoFixoRateadoPorUnidade(
  custosFixos: CustoFixoLegado[],
  volumeMensalEstimado: number,
  trabalhaEmCasa: boolean,
): number {
  if (volumeMensalEstimado <= 0) return 0;
  return totalCustosFixosEfetivo(custosFixos, trabalhaEmCasa) / volumeMensalEstimado;
}

export function tempoProducaoMinutos(
  produto: Pick<Produto, 'tempo_producao'> | undefined,
  ficha: FichaCustoPrecificacao | undefined,
): number {
  if (!produto) return 0;
  return n(ficha?.produtos?.tempo_producao ?? ficha?.tempo_producao ?? produto.tempo_producao);
}

/**
 * Custos diretos por unidade comercial, alinhados ao backend
 * (ProdutoCostResolver + LaborCostCalculator).
 */
export function calcularCustosUnitariosComerciais(input: {
  produto: Produto;
  ficha?: FichaCustoPrecificacao;
  custoMinutoTrabalho: number;
}): CustosUnitariosComerciais {
  const { produto, ficha, custoMinutoTrabalho } = input;
  const rend = rendimentoComercial(produto);

  if (produto.tipo === 'revenda') {
    const ingredientes = n(produto.custo_compra);
    return {
      rendimentoComercial: 1,
      ingredientes,
      embalagem: 0,
      maoDeObra: 0,
      custoDiretoTotal: ingredientes,
    };
  }

  if (!ficha) {
    return {
      rendimentoComercial: rend,
      ingredientes: 0,
      embalagem: 0,
      maoDeObra: 0,
      custoDiretoTotal: 0,
    };
  }

  const custoTotalReceita = n(ficha.custo_total);
  const embalagemReceita = n(ficha.custo_embalagem);

  let ingredientes: number;
  let embalagem: number;

  if (embalagemReceita > 0 && custoTotalReceita >= embalagemReceita) {
    // Legado: embalagem informada separadamente no cabeçalho da ficha.
    ingredientes = (custoTotalReceita - embalagemReceita) / rend;
    embalagem = embalagemReceita / rend;
  } else {
    // API atual: materiais (inclui embalagem como linha) → custo unitário único.
    ingredientes = custoUnitarioDaFicha(
      { custo_total: custoTotalReceita, custoUnitarioProducao: ficha.custoUnitarioProducao },
      rend,
    );
    embalagem = 0;
  }

  const tempoMin = tempoProducaoMinutos(produto, ficha);
  const maoDeObra =
    produto.tipo !== 'revenda' && tempoMin > 0
      ? (tempoMin * custoMinutoTrabalho) / rend
      : 0;

  return {
    rendimentoComercial: rend,
    ingredientes,
    embalagem,
    maoDeObra,
    custoDiretoTotal: ingredientes + embalagem + maoDeObra,
  };
}
