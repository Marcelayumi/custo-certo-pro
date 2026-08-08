/**
 * Compatibilidade dimensional de unidades (domínio CustoCerto).
 *
 * Regra: converte só dentro da mesma dimensão; nunca entre dimensões.
 * Reutiliza dimensaoUnidadeCompra / dimensaoUnidadeBase.
 */

import {
  dimensaoUnidadeBase,
  dimensaoUnidadeCompra,
  type DimensaoUnidade,
  type UnidadeCompra,
} from '@/lib/insumos/compraInsumo';
import { parseUnidadeImportacao } from '@/lib/importacao/tipos/insumos';
import type { UnidadeBase } from '@/types';

export type DimensaoUnidadeResolvida = DimensaoUnidade | 'desconhecida';

const BASES: UnidadeBase[] = ['g', 'ml', 'unidade', 'mm'];

function ehUnidadeBase(u: string): u is UnidadeBase {
  return (BASES as string[]).includes(u);
}

/** Resolve dimensão a partir de unidade de compra, base persistida ou texto bruto. */
export function obterDimensaoUnidade(
  unidade: string | null | undefined,
): DimensaoUnidadeResolvida {
  if (unidade == null) return 'desconhecida';
  const raw = String(unidade).trim();
  if (!raw) return 'desconhecida';

  const parseada = parseUnidadeImportacao(raw);
  if (parseada) return dimensaoUnidadeCompra(parseada);

  const lower = raw.toLowerCase();
  if (ehUnidadeBase(lower)) return dimensaoUnidadeBase(lower);
  // API / legado
  if (lower === 'un' || lower === 'und' || lower === 'unidade') return 'contagem';
  if (lower === 'g' || lower === 'grama' || lower === 'gramas') return 'massa';
  if (lower === 'ml') return 'volume';
  if (lower === 'mm') return 'comprimento';

  return 'desconhecida';
}

/** Mesma dimensão física (massa↔massa, etc.). Desconhecida nunca é compatível. */
export function unidadesSaoCompativeis(
  unidadeA: string | null | undefined,
  unidadeB: string | null | undefined,
): boolean {
  const da = obterDimensaoUnidade(unidadeA);
  const db = obterDimensaoUnidade(unidadeB);
  if (da === 'desconhecida' || db === 'desconhecida') return false;
  return da === db;
}

export function rotuloDimensaoParaUsuario(dimensao: DimensaoUnidadeResolvida): string {
  switch (dimensao) {
    case 'massa':
      return 'massa (g/kg)';
    case 'volume':
      return 'volume (ml/L)';
    case 'comprimento':
      return 'comprimento (mm/cm/m)';
    case 'contagem':
      return 'unidades';
    default:
      return 'unidade não reconhecida';
  }
}

export function rotuloDimensaoCurto(dimensao: DimensaoUnidadeResolvida): string {
  switch (dimensao) {
    case 'massa':
      return 'massa';
    case 'volume':
      return 'volume';
    case 'comprimento':
      return 'comprimento';
    case 'contagem':
      return 'unidades';
    default:
      return 'desconhecida';
  }
}

export type AvaliacaoCompatibilidadeUnidade = {
  compativel: boolean;
  /** Unidade de uso ou do catálogo não resolvida — exige confirmação. */
  precisaConfirmacao: boolean;
  dimensaoUso: DimensaoUnidadeResolvida;
  dimensaoCatalogo: DimensaoUnidadeResolvida;
  titulo: string | null;
  mensagem: string | null;
};

/**
 * Compara unidade utilizada na ficha × unidade-base do cadastro.
 * Não converte entre dimensões.
 */
export function avaliarCompatibilidadeUnidadeFicha(input: {
  nomeItem: string;
  unidadeUsoFicha: string | null | undefined;
  unidadeBaseCatalogo: string | null | undefined;
}): AvaliacaoCompatibilidadeUnidade {
  const nome = input.nomeItem.trim() || 'Este item';
  const dimensaoUso = obterDimensaoUnidade(input.unidadeUsoFicha);
  const dimensaoCatalogo = obterDimensaoUnidade(input.unidadeBaseCatalogo);

  if (!input.unidadeBaseCatalogo || !String(input.unidadeBaseCatalogo).trim()) {
    // Sem unidade no catálogo: não inventa incompatibilidade (dados de compra pendentes cobrem).
    return {
      compativel: true,
      precisaConfirmacao: false,
      dimensaoUso,
      dimensaoCatalogo: 'desconhecida',
      titulo: null,
      mensagem: null,
    };
  }

  if (!input.unidadeUsoFicha || !String(input.unidadeUsoFicha).trim()) {
    return {
      compativel: false,
      precisaConfirmacao: true,
      dimensaoUso: 'desconhecida',
      dimensaoCatalogo,
      titulo: 'Unidade precisa de revisão',
      mensagem: `${nome} está vinculado, mas a unidade utilizada na receita não foi reconhecida.`,
    };
  }

  if (dimensaoUso === 'desconhecida' || dimensaoCatalogo === 'desconhecida') {
    return {
      compativel: false,
      precisaConfirmacao: true,
      dimensaoUso,
      dimensaoCatalogo,
      titulo: 'Unidade precisa de revisão',
      mensagem: `${nome} precisa de confirmação de unidade antes de precificar.`,
    };
  }

  if (dimensaoUso === dimensaoCatalogo) {
    return {
      compativel: true,
      precisaConfirmacao: false,
      dimensaoUso,
      dimensaoCatalogo,
      titulo: null,
      mensagem: null,
    };
  }

  return {
    compativel: false,
    precisaConfirmacao: false,
    dimensaoUso,
    dimensaoCatalogo,
    titulo: 'Unidade precisa de revisão',
    mensagem:
      `${nome} está cadastrada por ${rotuloDimensaoCurto(dimensaoCatalogo)}, mas nesta receita aparece em ${rotuloDimensaoCurto(dimensaoUso)}. ` +
      `Não conseguimos confirmar automaticamente a equivalência — isso pode alterar o custo calculado.`,
  };
}

/** Mensagem do modal da ficha (orientação, sem afirmar erro absoluto). */
export function mensagemIncompatibilidadeModal(input: {
  nomeItem: string;
  unidadeUsoFicha: string | null | undefined;
  unidadeBaseCatalogo: string | null | undefined;
}): string | null {
  const a = avaliarCompatibilidadeUnidadeFicha(input);
  if (a.compativel) return null;
  const nome = input.nomeItem.trim() || 'Este item';
  return (
    `Unidade precisa ser revisada. O cadastro de ${nome} utiliza ${rotuloDimensaoCurto(a.dimensaoCatalogo)}, ` +
    `mas nesta ficha aparece em ${rotuloDimensaoCurto(a.dimensaoUso)}. ` +
    `Não conseguimos confirmar automaticamente a equivalência entre essas unidades — ` +
    `o custo pode estar correto ou não, dependendo de como o item é utilizado.`
  );
}

/** Normaliza unidade de compra parseável a partir de texto (para testes/helpers). */
export function resolverUnidadeCompra(
  unidade: string | null | undefined,
): UnidadeCompra | null {
  if (unidade == null) return null;
  return parseUnidadeImportacao(String(unidade));
}
