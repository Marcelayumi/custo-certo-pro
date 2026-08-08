/**
 * Helpers de apresentação da etapa Correções Inteligentes.
 * Não altera regras de negócio — apenas agrupa e interpreta dados para a UI.
 */

import { colunaPorCampo } from '@/lib/importacao/mapeamentoColunas';
import type { CorrecaoInteligente } from '@/lib/importacao/correcoesInteligentes/tiposCorrecoes';
import { normalizarTexto } from '@/lib/importacao/texto';
import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';
import { CAMPOS_FICHA } from '@/lib/importacao/tipos/fichas';
import { CAMPOS_INSUMO } from '@/lib/importacao/tipos/insumos';

export type FontePlanilhaCorrecoes = {
  origemItemId?: string;
  linhas: Record<string, string>[];
};

export type ItemReceitaResumo = {
  indiceLinha: number;
  ingrediente: string;
  quantidade: string;
  unidade: string;
  problematico: boolean;
  problemaUnidade?: boolean;
  problemaQuantidade?: boolean;
};

export type GrupoReceitaPendencias = {
  chave: string;
  produto: string;
  origemItemId?: string;
  pendencias: CorrecaoInteligente[];
  ingredientes: ItemReceitaResumo[];
};

const TIPOS_MANUAIS = new Set<CorrecaoInteligente['tipo']>([
  'unidade-escolha',
  'quantidade-vazia',
  'quantidade-invalida',
]);

export function ehCorrecaoManual(c: CorrecaoInteligente): boolean {
  return TIPOS_MANUAIS.has(c.tipo);
}

export function ehCorrecaoAutomatica(c: CorrecaoInteligente): boolean {
  return !ehCorrecaoManual(c);
}

function lerCampoLinha(
  valores: Record<string, string>,
  porCampo: Record<string, string | null>,
  campoId: string,
): string {
  const coluna = porCampo[campoId] ?? null;
  if (!coluna) return '';
  return String(valores[coluna] ?? '').trim();
}

function chaveProduto(produto: string, origemItemId?: string): string {
  const base = normalizarTexto(produto) || '__sem_produto__';
  return `${origemItemId ?? ''}::${base}`;
}

export function tituloPendenciaCurto(correcao: CorrecaoInteligente): string {
  switch (correcao.tipo) {
    case 'unidade-escolha':
      return 'Unidade inválida';
    case 'quantidade-vazia':
      return 'Quantidade vazia';
    case 'quantidade-invalida':
      return 'Quantidade inválida';
    default:
      return correcao.titulo;
  }
}

/** Resumo hierárquico das ações manuais ainda necessárias. */
export function montarResumoAcoesCorrecoes(correcoes: CorrecaoInteligente[]): {
  totalAcoes: number;
  unidades: number;
  quantidades: number;
  ingredientesAfetados: number;
  conversoes: number;
} {
  const manuais = correcoes.filter(
    (c) =>
      ehCorrecaoManual(c) &&
      !(c.tipo === 'unidade-escolha' && c.unidadeEscolhida),
  );
  const unidades = manuais.filter((c) => c.tipo === 'unidade-escolha').length;
  const quantidades = manuais.filter(
    (c) => c.tipo === 'quantidade-vazia' || c.tipo === 'quantidade-invalida',
  ).length;
  const conversoes = correcoes.filter(
    (c) =>
      !ehCorrecaoManual(c) &&
      c.confianca === 'baixa' &&
      c.estado === 'pendente',
  ).length;
  const ingredientes = new Set(
    manuais
      .map((c) => c.detalhe?.ingrediente || c.contexto || '')
      .filter(Boolean),
  );
  return {
    totalAcoes: manuais.length + conversoes,
    unidades,
    quantidades,
    ingredientesAfetados: ingredientes.size,
    conversoes,
  };
}

export function listarIngredientesReceita(input: {
  linhas: Record<string, string>[];
  mapeamento: MapeamentoColunas;
  produto: string;
  problemasPorLinha: Map<number, { unidade?: boolean; quantidade?: boolean }>;
}): ItemReceitaResumo[] {
  const porCampo = colunaPorCampo(input.mapeamento);
  const chaveAlvo = normalizarTexto(input.produto);
  const itens: ItemReceitaResumo[] = [];

  input.linhas.forEach((valores, indiceLinha) => {
    const temAlgo = Object.values(valores).some((v) => String(v ?? '').trim());
    if (!temAlgo) return;

    const produto = lerCampoLinha(valores, porCampo, CAMPOS_FICHA.produto);
    const ingrediente =
      lerCampoLinha(valores, porCampo, CAMPOS_FICHA.ingrediente) ||
      lerCampoLinha(valores, porCampo, CAMPOS_INSUMO.nome);
    if (!ingrediente && !produto) return;

    if (chaveAlvo) {
      if (normalizarTexto(produto) !== chaveAlvo) return;
    } else if (produto) {
      return;
    }

    const problema = input.problemasPorLinha.get(indiceLinha);
    itens.push({
      indiceLinha,
      ingrediente: ingrediente || '—',
      quantidade: lerCampoLinha(valores, porCampo, CAMPOS_FICHA.quantidade),
      unidade: lerCampoLinha(valores, porCampo, CAMPOS_FICHA.unidade),
      problematico: !!problema,
      problemaUnidade: problema?.unidade,
      problemaQuantidade: problema?.quantidade,
    });
  });

  return itens;
}

function resolverFonte(
  fontes: FontePlanilhaCorrecoes[],
  origemItemId?: string,
): FontePlanilhaCorrecoes | undefined {
  if (origemItemId) {
    return fontes.find((f) => f.origemItemId === origemItemId) ?? fontes[0];
  }
  return fontes[0];
}

export function agruparPendenciasPorReceita(input: {
  correcoes: CorrecaoInteligente[];
  mapeamento: MapeamentoColunas;
  fontes: FontePlanilhaCorrecoes[];
}): GrupoReceitaPendencias[] {
  const manuais = input.correcoes.filter(ehCorrecaoManual);
  const grupos = new Map<string, GrupoReceitaPendencias>();

  for (const correcao of manuais) {
    const produto = correcao.detalhe?.produto?.trim() || '';
    const chave = chaveProduto(produto, correcao.origemItemId);
    let grupo = grupos.get(chave);
    if (!grupo) {
      grupo = {
        chave,
        produto: produto || correcao.detalhe?.ingrediente || correcao.contexto || 'Receita',
        origemItemId: correcao.origemItemId,
        pendencias: [],
        ingredientes: [],
      };
      grupos.set(chave, grupo);
    }
    grupo.pendencias.push(correcao);
  }

  for (const grupo of grupos.values()) {
    const problemasPorLinha = new Map<number, { unidade?: boolean; quantidade?: boolean }>();
    for (const p of grupo.pendencias) {
      const indice = p.detalhe?.indiceLinha ?? p.patches[0]?.indiceLinha;
      if (typeof indice !== 'number') continue;
      const atual = problemasPorLinha.get(indice) ?? {};
      if (p.tipo === 'unidade-escolha') atual.unidade = true;
      if (p.tipo === 'quantidade-vazia' || p.tipo === 'quantidade-invalida') {
        atual.quantidade = true;
      }
      problemasPorLinha.set(indice, atual);
    }
    const fonte = resolverFonte(input.fontes, grupo.origemItemId);
    if (fonte) {
      grupo.ingredientes = listarIngredientesReceita({
        linhas: fonte.linhas,
        mapeamento: input.mapeamento,
        produto: grupo.pendencias[0]?.detalhe?.produto ?? '',
        problemasPorLinha,
      });
    }
  }

  return Array.from(grupos.values());
}
