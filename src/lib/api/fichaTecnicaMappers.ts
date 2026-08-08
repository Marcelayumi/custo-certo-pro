import type {

  FichaTecnicaDetailApi,

  FichaTecnicaItemUpsertApi,

  FichaTecnicaListItemApi,

  FichaTecnicaUpsertApi,

} from '@/types/fichaTecnica';

import type { FichaTecnica } from '@/types';

import type { FichaResumo } from '@/lib/products/enrichProdutos';

import { gerarId } from '@/lib/formatters';



function n(v: string | number | null | undefined): number {

  if (v === null || v === undefined) return 0;

  const x = typeof v === 'number' ? v : Number(v);

  return Number.isFinite(x) ? x : 0;

}



/** Custo por unidade de rendimento (g, ml ou un) a partir do resumo da ficha técnica. */

export function custoUnitarioDaFicha(

  ficha: Pick<FichaResumo, 'custo_total' | 'custoUnitarioProducao'> | null | undefined,

  rendimentoProduto = 1,

): number {

  if (!ficha) return 0;

  const unitarioApi = n(ficha.custoUnitarioProducao);

  if (unitarioApi > 0) return unitarioApi;

  const total = n(ficha.custo_total);

  const rendimento = rendimentoProduto > 0 ? rendimentoProduto : 1;

  if (total <= 0) return 0;

  return total / rendimento;

}



/** Resumo API → formato usado por enrichProdutos / catálogo. */

export function fichaApiResumoParaLegado(item: FichaTecnicaListItemApi): FichaResumo {

  return {

    id: item.produtoId,

    produto_id: item.produtoId,

    custo_total: n(item.custoTotalMateriais),

    custo_embalagem: 0,

    revisaoAtual: item.revisaoAtual,

    custoUnitarioProducao: n(item.custoUnitarioProducao),

    quantidadeItens: item.quantidadeItens,

    possuiEmbalagem: item.possuiEmbalagem,

    atualizadoEm: item.atualizadoEm,

    produtoNome: item.produtoNome,

  };

}



/**

 * Compatibilidade com telas que esperam `FichaTecnica`.

 * Detalhe/itens: GET Java (`useFichaTecnicaDetail`).

 */

export function fichaApiParaFichaLegado(item: FichaTecnicaListItemApi): FichaTecnica & {

  produto_id: string;

  revisaoAtual?: number;

  possuiEmbalagem?: boolean;

  quantidadeItens?: number;

} {

  const resumo = fichaApiResumoParaLegado(item);

  return {

    id: resumo.id,

    produto_id: resumo.produto_id,

    custo_embalagem: resumo.custo_embalagem,

    custo_total: resumo.custo_total,

    custoUnitarioProducao: resumo.custoUnitarioProducao,

    created_at: item.atualizadoEm,

    updated_at: item.atualizadoEm,

    revisaoAtual: item.revisaoAtual,

    possuiEmbalagem: item.possuiEmbalagem,

    quantidadeItens: item.quantidadeItens,

  };

}



export type FichaFormComposicao = {

  tempId: string;

  tipo: 'ingrediente' | 'preparo';

  referencia_id: string;

  quantidade: number;

};



export type FichaFormEmbalagem = {

  tempId: string;

  ingrediente_id: string;

  /** Quantidade utilizada na ficha (não assumir 1 ao carregar do GET). */
  quantidade: number;

};



/** @deprecated use FichaFormComposicao */

export type FichaFormItem = {

  tempId: string;

  ingrediente_id: string;

  quantidade: number;

};



/** Formulário → payload PUT Java. */

export function formularioParaFichaUpsertApi(input: {

  composicao: FichaFormComposicao[];

  embalagens: Array<{ ingrediente_id: string; quantidade: number }>;

}): FichaTecnicaUpsertApi {

  const itens: FichaTecnicaItemUpsertApi[] = [];



  for (const item of input.composicao) {

    if (!item.referencia_id || item.quantidade <= 0) continue;

    if (item.tipo === 'preparo') {

      itens.push({

        tipoItem: 'PREPARO',

        preparoProdutoId: item.referencia_id,

        quantidade: Number(item.quantidade),

      });

    } else {

      itens.push({

        tipoItem: 'INSUMO',

        insumoId: item.referencia_id,

        quantidade: Number(item.quantidade),

      });

    }

  }



  for (const emb of input.embalagens) {

    const qtd = Number(emb.quantidade);
    if (!emb.ingrediente_id || !(qtd > 0)) continue;

    itens.push({

      tipoItem: 'EMBALAGEM',

      insumoId: emb.ingrediente_id,

      quantidade: qtd,

    });

  }



  return { itens };

}



/** GET detalhe → estado do formulário. */

export function fichaDetailParaFormulario(detail: FichaTecnicaDetailApi): {

  composicao: FichaFormComposicao[];

  embalagens: FichaFormEmbalagem[];

} {

  const composicao: FichaFormComposicao[] = [];

  const embalagens: FichaFormEmbalagem[] = [];



  for (const row of detail.itens) {

    if (row.tipoItem === 'EMBALAGEM') {

      embalagens.push({

        tempId: gerarId(),

        ingrediente_id: row.insumoId ?? '',

        quantidade: n(row.quantidade),

      });

    } else if (row.tipoItem === 'PREPARO') {

      composicao.push({

        tempId: gerarId(),

        tipo: 'preparo',

        referencia_id: row.preparoProdutoId ?? '',

        quantidade: n(row.quantidade),

      });

    } else {

      composicao.push({

        tempId: gerarId(),

        tipo: 'ingrediente',

        referencia_id: row.insumoId ?? '',

        quantidade: n(row.quantidade),

      });

    }

  }



  return { composicao, embalagens };

}


