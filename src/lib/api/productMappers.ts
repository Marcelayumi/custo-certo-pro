import type {
  ProductApi,
  ProductCategoriaApi,
  ProductCreateApi,
  ProductTipoApi,
  ProductUnidadeRendimentoApi,
  ProductUpdateApi,
} from '@/types/product';
import type { CategoriaProduto, Produto, TipoProduto, UnidadeRendimento } from '@/types';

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

export function unidadeRendimentoLegadoParaApi(
  unidade: UnidadeRendimento | null | undefined,
): ProductUnidadeRendimentoApi | null {
  if (!unidade) return null;
  const map: Record<UnidadeRendimento, ProductUnidadeRendimentoApi> = {
    g: 'G',
    ml: 'ML',
    unidade: 'UNIDADE',
  };
  return map[unidade] ?? null;
}

export function unidadeRendimentoApiParaLegado(
  unidade: ProductUnidadeRendimentoApi | null | undefined,
): UnidadeRendimento | null {
  if (!unidade) return null;
  const map: Record<ProductUnidadeRendimentoApi, UnidadeRendimento> = {
    G: 'g',
    ML: 'ml',
    UNIDADE: 'unidade',
  };
  return map[unidade] ?? null;
}

/** Supabase legado → API Java */
export function tipoLegadoParaApi(tipo: TipoProduto): ProductTipoApi {
  if (tipo === 'revenda') return 'REVENDA';
  if (tipo === 'preparo') return 'PREPARO';
  return 'PRODUCAO';
}

/**
 * API Java → legado: PRODUCAO + rendimento &gt; 1 → receita; PREPARO → preparo.
 */
export function tipoApiParaLegado(tipo: ProductTipoApi, rendimento: number): TipoProduto {
  if (tipo === 'REVENDA') return 'revenda';
  if (tipo === 'PREPARO') return 'preparo';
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
    unidade_rendimento: unidadeRendimentoApiParaLegado(p.unidadeRendimento),
    tempo_producao: p.tempoProducaoMinutos,
    categoria: categoriaApiParaLegado(p.categoria),
    incluir_custo_fixo: p.incluirCustoFixoPrecificacao ?? false,
    created_at: p.criadoEm,
    updated_at: p.atualizadoEm,
    version: p.version,
    ativo: p.ativo,
    produtos_taxas: [],
    fichas_tecnicas: [],
  };
}

function resolverRendimentoPayload(tipo: TipoProduto, rendimento?: number): number {
  if (tipo === 'preparo') return rendimento ?? 1;
  if (tipo === 'receita') return rendimento ?? 1;
  return 1;
}

export function criarPayloadApi(input: {
  nome: string;
  tipo: TipoProduto;
  preco_venda: number;
  custo_compra?: number | null;
  rendimento?: number;
  unidade_rendimento?: UnidadeRendimento | null;
  tempo_producao?: number;
  categoria?: CategoriaProduto;
}): ProductCreateApi {
  const rendimento = resolverRendimentoPayload(input.tipo, input.rendimento);
  return {
    nome: input.nome.trim(),
    tipo: tipoLegadoParaApi(input.tipo),
    precoVenda: input.tipo === 'preparo' ? 0 : input.preco_venda,
    custoCompra: input.tipo === 'revenda' ? input.custo_compra ?? null : null,
    rendimento,
    unidadeRendimento:
      input.tipo === 'preparo'
        ? unidadeRendimentoLegadoParaApi(input.unidade_rendimento ?? 'g')
        : null,
    tempoProducaoMinutos: input.tempo_producao ?? 0,
    categoria: input.tipo !== 'revenda' && input.tipo !== 'preparo'
      ? categoriaLegadoParaApi(input.categoria ?? null)
      : null,
    incluirCustoFixoPrecificacao: false,
  };
}

export function atualizarPayloadApiFromForm(
  input: {
    nome: string;
    tipo: TipoProduto;
    preco_venda: number;
    custo_compra?: number | null;
    rendimento?: number;
    unidade_rendimento?: UnidadeRendimento | null;
    tempo_producao?: number;
    categoria?: CategoriaProduto;
    incluir_custo_fixo?: boolean;
  },
  existente: { version?: number | null; ativo?: boolean; incluir_custo_fixo?: boolean }
): ProductUpdateApi {
  const rendimento = resolverRendimentoPayload(input.tipo, input.rendimento);
  return {
    nome: input.nome.trim(),
    tipo: tipoLegadoParaApi(input.tipo),
    precoVenda: input.tipo === 'preparo' ? 0 : input.preco_venda,
    custoCompra: input.tipo === 'revenda' ? input.custo_compra ?? null : null,
    rendimento,
    unidadeRendimento:
      input.tipo === 'preparo'
        ? unidadeRendimentoLegadoParaApi(input.unidade_rendimento ?? 'g')
        : null,
    tempoProducaoMinutos: input.tempo_producao ?? 0,
    categoria: input.tipo !== 'revenda' && input.tipo !== 'preparo'
      ? categoriaLegadoParaApi(input.categoria ?? null)
      : null,
    ativo: existente.ativo ?? true,
    incluirCustoFixoPrecificacao: input.incluir_custo_fixo ?? existente.incluir_custo_fixo ?? false,
    version: existente.version ?? undefined,
  };
}

/** Atualiza apenas a preferência de custo fixo na precificação do produto. */
export function atualizarPreferenciaCustoFixoPayload(
  produto: ProdutoListItem,
  incluirCustoFixo: boolean,
): ProductUpdateApi {
  return atualizarPayloadApiFromForm(
    {
      nome: produto.nome,
      tipo: produto.tipo as TipoProduto,
      preco_venda: Number(produto.preco_venda),
      custo_compra: produto.custo_compra != null ? Number(produto.custo_compra) : null,
      rendimento: produto.rendimento ?? 1,
      unidade_rendimento: produto.unidade_rendimento ?? null,
      tempo_producao: produto.tempo_producao ?? 0,
      categoria: produto.categoria ?? null,
      incluir_custo_fixo: incluirCustoFixo,
    },
    { version: produto.version, ativo: produto.ativo ?? true },
  );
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
      unidade_rendimento: produto.unidade_rendimento ?? null,
      tempo_producao: Math.max(0, Math.floor(tempoMinutos)),
      categoria: produto.categoria ?? null,
      incluir_custo_fixo: produto.incluir_custo_fixo ?? false,
    },
    { version: produto.version, ativo: produto.ativo ?? true }
  );
}
