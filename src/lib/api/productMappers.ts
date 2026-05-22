import type {
  ProductApi,
  ProductCategoriaApi,
  ProductCreateApi,
  ProductTipoApi,
  ProductUpdateApi,
} from '@/types/product';
import type { CategoriaProduto, Produto, TipoProduto } from '@/types';

function n(v: string | number | null | undefined): number {
  if (v === null || v === undefined) return 0;
  const x = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(x) ? x : 0;
}

/** Produto na lista com campos extras usados pela tela (compatível Supabase). */
export type ProdutoListItem = Produto & {
  version?: number | null;
  ativo?: boolean;
  produtos_taxas?: Array<{
    id: string;
    custo_variavel_id: string;
    custos_variaveis?: { id: string; nome: string; tipo: string; valor: number };
  }>;
  fichas_tecnicas?: Array<{ id: string; custo_total: number; custo_embalagem: number }>;
};

/** Supabase legado → API Java */
export function tipoLegadoParaApi(tipo: TipoProduto): ProductTipoApi {
  return tipo === 'revenda' ? 'REVENDA' : 'PRODUCAO';
}

/**
 * API Java → legado: PRODUCAO + rendimento &gt; 1 → receita; senão unitario.
 */
export function tipoApiParaLegado(tipo: ProductTipoApi, rendimento: number): TipoProduto {
  if (tipo === 'REVENDA') return 'revenda';
  return rendimento > 1 ? 'receita' : 'unitario';
}

export function categoriaLegadoParaApi(cat: CategoriaProduto): ProductCategoriaApi | null {
  if (!cat) return null;
  return cat === 'doce' ? 'DOCE' : 'SALGADO';
}

export function categoriaApiParaLegado(cat: ProductCategoriaApi | null): CategoriaProduto {
  if (!cat) return null;
  return cat === 'DOCE' ? 'doce' : 'salgado';
}

export function productApiParaLegado(p: ProductApi): ProdutoListItem {
  const rendimento = n(p.rendimento) || 1;
  return {
    id: p.id,
    nome: p.nome,
    tipo: tipoApiParaLegado(p.tipo, rendimento),
    preco_venda: n(p.precoVenda),
    custo_compra: p.custoCompra != null ? n(p.custoCompra) : null,
    rendimento,
    tempo_producao: p.tempoProducaoMinutos,
    categoria: categoriaApiParaLegado(p.categoria),
    created_at: p.criadoEm,
    updated_at: p.atualizadoEm,
    version: p.version,
    ativo: p.ativo,
    produtos_taxas: [],
    fichas_tecnicas: [],
  };
}

export function criarPayloadApi(input: {
  nome: string;
  tipo: TipoProduto;
  preco_venda: number;
  custo_compra?: number | null;
  rendimento?: number;
  tempo_producao?: number;
  categoria?: CategoriaProduto;
}): ProductCreateApi {
  const rendimento = input.tipo === 'receita' ? (input.rendimento ?? 1) : 1;
  return {
    nome: input.nome.trim(),
    tipo: tipoLegadoParaApi(input.tipo),
    precoVenda: input.preco_venda,
    custoCompra: input.tipo === 'revenda' ? input.custo_compra ?? null : null,
    rendimento,
    tempoProducaoMinutos: input.tempo_producao ?? 0,
    categoria: input.tipo !== 'revenda' ? categoriaLegadoParaApi(input.categoria ?? null) : null,
  };
}

export function atualizarPayloadApiFromForm(
  input: {
    nome: string;
    tipo: TipoProduto;
    preco_venda: number;
    custo_compra?: number | null;
    rendimento?: number;
    tempo_producao?: number;
    categoria?: CategoriaProduto;
  },
  existente: { version?: number | null; ativo?: boolean }
): ProductUpdateApi {
  const rendimento = input.tipo === 'receita' ? (input.rendimento ?? 1) : 1;
  return {
    nome: input.nome.trim(),
    tipo: tipoLegadoParaApi(input.tipo),
    precoVenda: input.preco_venda,
    custoCompra: input.tipo === 'revenda' ? input.custo_compra ?? null : null,
    rendimento,
    tempoProducaoMinutos: input.tempo_producao ?? 0,
    categoria: input.tipo !== 'revenda' ? categoriaLegadoParaApi(input.categoria ?? null) : null,
    ativo: existente.ativo ?? true,
    version: existente.version ?? undefined,
  };
}

/** Atualiza apenas tempo de produção no produto Java (após salvar ficha). */
export function atualizarTempoProducaoPayload(
  produto: ProdutoListItem,
  tempoMinutos: number
): ProductUpdateApi {
  return atualizarPayloadApiFromForm(
    {
      nome: produto.nome,
      tipo: produto.tipo as TipoProduto,
      preco_venda: Number(produto.preco_venda),
      custo_compra: produto.custo_compra != null ? Number(produto.custo_compra) : null,
      rendimento: produto.rendimento ?? 1,
      tempo_producao: Math.max(0, Math.floor(tempoMinutos)),
      categoria: produto.categoria ?? null,
    },
    { version: produto.version, ativo: produto.ativo ?? true }
  );
}
