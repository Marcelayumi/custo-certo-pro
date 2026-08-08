import type {
  InsumoApi,
  InsumoCreateApi,
  InsumoUpdateApi,
  TipoInsumoApi,
  UnidadeMedidaApi,
} from '@/types/insumo';
import type { Ingrediente, UnidadeBase } from '@/types';

const EMB_PREFIX = '[EMB] ';

function n(v: string | number | null | undefined): number {
  if (v === null || v === undefined) return 0;
  const x = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(x) ? x : 0;
}

/** Item de lista compatível com telas legado (`Ingrediente`) + metadados API. */
export type InsumoListItem = Ingrediente & {
  tipoInsumo: TipoInsumoApi;
  ativo?: boolean;
  version?: number | null;
};

export function unidadeApiParaLegado(u: UnidadeMedidaApi): UnidadeBase {
  switch (u) {
    case 'ML':
      return 'ml';
    case 'UNIDADE':
      return 'unidade';
    case 'MM':
      return 'mm';
    default:
      return 'g';
  }
}

export function unidadeLegadoParaApi(u: UnidadeBase): UnidadeMedidaApi {
  switch (u) {
    case 'ml':
      return 'ML';
    case 'unidade':
      return 'UNIDADE';
    case 'mm':
      return 'MM';
    default:
      return 'G';
  }
}

export function tipoLegadoParaApi(categoria: 'ingrediente' | 'embalagem'): TipoInsumoApi {
  return categoria === 'embalagem' ? 'EMBALAGEM' : 'INGREDIENTE';
}

/** API Java → formato legado usado por Ingredientes (tipoInsumo; sem prefixo [EMB]). */
export function insumoApiParaLegado(i: InsumoApi): InsumoListItem {
  const nomeLimpo =
    i.tipo === 'EMBALAGEM' && i.nome.startsWith(EMB_PREFIX)
      ? i.nome.slice(EMB_PREFIX.length)
      : i.nome;
  return {
    id: i.id,
    nome: nomeLimpo,
    unidade_base: unidadeApiParaLegado(i.unidadeMedida),
    custo_embalagem: n(i.precoLote),
    quantidade_embalagem: n(i.quantidadeLote),
    custo_unitario: n(i.precoUnitarioCalculado),
    created_at: i.criadoEm,
    updated_at: i.atualizadoEm,
    tipoInsumo: i.tipo,
    ativo: i.ativo,
    version: i.version,
  };
}

/** Supabase legado → API (create). */
export function criarPayloadApiFromForm(input: {
  nome: string;
  unidade_base: UnidadeBase;
  custo_embalagem: number;
  quantidade_embalagem: number;
  categoria: 'ingrediente' | 'embalagem';
}): InsumoCreateApi {
  const isEmb = input.categoria === 'embalagem';
  const nome = isEmb
    ? input.nome.trim().replace(/^\[EMB\]\s*/i, '')
    : input.nome.trim();
  return {
    nome,
    tipo: tipoLegadoParaApi(input.categoria),
    unidadeMedida: unidadeLegadoParaApi(input.unidade_base),
    precoLote: input.custo_embalagem,
    quantidadeLote: input.quantidade_embalagem,
  };
}

export function atualizarPayloadApiFromForm(
  input: {
    nome: string;
    unidade_base: UnidadeBase;
    custo_embalagem: number;
    quantidade_embalagem: number;
    categoria: 'ingrediente' | 'embalagem';
  },
  existente: { ativo?: boolean; version?: number | null }
): InsumoUpdateApi {
  const base = criarPayloadApiFromForm(input);
  return {
    ...base,
    ativo: existente.ativo ?? true,
    version: existente.version ?? undefined,
  };
}

/** Identifica embalagem: API usa tipo; Supabase legado usa prefixo. */
export function isEmbalagemInsumo(item: Pick<InsumoListItem, 'nome' | 'tipoInsumo'>): boolean {
  if (item.tipoInsumo) {
    return item.tipoInsumo === 'EMBALAGEM';
  }
  return item.nome.startsWith(EMB_PREFIX);
}

export function nomeExibicaoInsumo(nome: string, tipoInsumo?: TipoInsumoApi): string {
  if (tipoInsumo === 'EMBALAGEM' || nome.startsWith(EMB_PREFIX)) {
    return nome.startsWith(EMB_PREFIX) ? nome : `${EMB_PREFIX}${nome}`;
  }
  return nome;
}

export function nomeFormularioInsumo(nome: string): string {
  return nome.startsWith(EMB_PREFIX) ? nome.slice(EMB_PREFIX.length) : nome;
}
