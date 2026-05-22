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
 * Compatibilidade com telas que esperam `FichaTecnica` (Supabase).
 * Leitura API não traz itens — composição continua via useFichasTecnicas no save.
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
    tempo_producao: 0,
    created_at: item.atualizadoEm,
    updated_at: item.atualizadoEm,
    revisaoAtual: item.revisaoAtual,
    possuiEmbalagem: item.possuiEmbalagem,
    quantidadeItens: item.quantidadeItens,
  };
}

export function supabaseFichaParaResumo(f: FichaTecnica & { produto_id: string }): FichaResumo {
  return {
    id: f.id,
    produto_id: f.produto_id,
    custo_total: Number(f.custo_total),
    custo_embalagem: Number(f.custo_embalagem ?? 0),
  };
}

export type FichaFormItem = {
  tempId: string;
  ingrediente_id: string;
  quantidade: number;
};

export type FichaFormEmbalagem = {
  tempId: string;
  ingrediente_id: string;
};

/** Formulário → payload PUT Java. */
export function formularioParaFichaUpsertApi(input: {
  itens: Array<{ ingrediente_id: string; quantidade: number }>;
}): FichaTecnicaUpsertApi {
  const itens: FichaTecnicaItemUpsertApi[] = input.itens
    .filter((i) => i.ingrediente_id && i.quantidade > 0)
    .map((i) => ({
      insumoId: i.ingrediente_id,
      quantidade: Number(i.quantidade),
    }));
  return { itens };
}

/** GET detalhe → estado do formulário (ingredientes vs embalagens por tipoInsumo). */
export function fichaDetailParaFormulario(detail: FichaTecnicaDetailApi): {
  itens: FichaFormItem[];
  embalagens: FichaFormEmbalagem[];
} {
  const itens: FichaFormItem[] = [];
  const embalagens: FichaFormEmbalagem[] = [];

  for (const row of detail.itens) {
    if (row.tipoInsumo === 'EMBALAGEM') {
      embalagens.push({
        tempId: gerarId(),
        ingrediente_id: row.insumoId,
      });
    } else {
      itens.push({
        tempId: gerarId(),
        ingrediente_id: row.insumoId,
        quantidade: n(row.quantidade),
      });
    }
  }

  return { itens, embalagens };
}
