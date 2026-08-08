/**
 * Regra permanente do CustoCerto:
 *
 * Dados de FICHA TÉCNICA descrevem uso na receita (nome, quantidade utilizada, unidade).
 * Nunca devem preencher automaticamente dados de COMPRA do ingrediente
 * (preço da embalagem, quantidade comprada, unidade de compra).
 *
 * Quantidade utilizada na receita ≠ quantidade da embalagem comprada.
 */

import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';
import { montarPayloadQuantidadeCompra } from '@/lib/insumos/compraInsumo';
import type { InsumoInput } from '@/hooks/useInsumos';

export type DadosCompraInsumoInformados = {
  nome: string;
  custo_embalagem: number;
  quantidadeEmbalagem: number;
  unidadeCompra: UnidadeCompra;
  categoria?: 'ingrediente' | 'embalagem';
};

/**
 * Monta o payload de criação/atualização a partir de dados de COMPRA informados pelo usuário.
 * Proibido passar quantidade/unidade vindas da linha da ficha técnica.
 */
export function montarInsumoInputDeCompra(dados: DadosCompraInsumoInformados): InsumoInput {
  const categoria = dados.categoria ?? 'ingrediente';
  const qtd = montarPayloadQuantidadeCompra({
    quantidadeEmbalagem: dados.quantidadeEmbalagem,
    unidadeCompra: dados.unidadeCompra,
    categoria,
  });
  return {
    nome: dados.nome.trim(),
    custo_embalagem: dados.custo_embalagem,
    quantidade_embalagem: qtd.quantidade_embalagem,
    unidade_base: qtd.unidade_base,
    categoria,
  };
}

/** Preço placeholder usado historicamente na importação — nunca reintroduzir. */
export const PRECO_FICTICIO_IMPORTACAO_PROIBIDO = 0.01;

export function compraInsumoEstaCompleta(input: {
  custo_embalagem: number;
  quantidade_embalagem: number;
}): boolean {
  return input.custo_embalagem > 0 && input.quantidade_embalagem > 0;
}
