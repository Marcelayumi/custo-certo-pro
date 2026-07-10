import type { ProductHealth } from '@/lib/productHealth';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import { tempoProducaoMinutos } from '@/lib/precificacao/custoUnitarioComercial';

export type FiltroPrecificacao =
  | 'todos'
  | 'sem-ficha'
  | 'sem-preco'
  | 'margem-baixa'
  | 'precificados';

export type ProdutoPainelPrecificacao = ProdutoListItem & {
  temFicha: boolean;
  prioridade: number;
};

export type ResumoPrecificacao = {
  cadastrados: number;
  precificados: number;
  pendentes: number;
  margemBaixa: number;
  semFicha: number;
};

export type IndicadorResumoPrecificacao = {
  filtro: FiltroPrecificacao;
  rotulo: string;
  semantico: 'neutral' | 'positive' | 'attention' | 'critical';
};

export const INDICADORES_RESUMO_PRECIFICACAO: IndicadorResumoPrecificacao[] = [
  { filtro: 'todos', rotulo: 'Produtos cadastrados', semantico: 'neutral' },
  { filtro: 'precificados', rotulo: 'Precificados', semantico: 'positive' },
  { filtro: 'sem-preco', rotulo: 'Pendentes', semantico: 'attention' },
  { filtro: 'margem-baixa', rotulo: 'Margem baixa', semantico: 'attention' },
  { filtro: 'sem-ficha', rotulo: 'Sem ficha', semantico: 'attention' },
];

export function produtoTemFicha(
  produto: ProdutoListItem,
  fichas: Array<{ produto_id: string }>,
): boolean {
  if (produto.tipo === 'revenda') return true;
  return fichas.some((f) => f.produto_id === produto.id);
}

export function margemNegativa(saude?: ProductHealth): boolean {
  return saude?.margemClassificacao === 'NEGATIVA' || saude?.emRiscoFinanceiro === true;
}

export function margemBaixa(saude?: ProductHealth): boolean {
  return saude?.margemClassificacao === 'APERTADA';
}

export function prioridadePrecificacao(
  produto: ProdutoListItem,
  temFicha: boolean,
  saude?: ProductHealth,
): number {
  if (produto.tipo !== 'revenda' && !temFicha) return 0;
  if (Number(produto.preco_venda) <= 0) return 1;
  if (margemNegativa(saude)) return 2;
  if (margemBaixa(saude)) return 3;
  return 4;
}

export function ordenarPorPrioridadePrecificacao<T extends { prioridade: number; nome: string }>(
  lista: T[],
): T[] {
  return [...lista].sort((a, b) => {
    if (a.prioridade !== b.prioridade) return a.prioridade - b.prioridade;
    return a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' });
  });
}

export function valorIndicadorResumo(
  filtro: FiltroPrecificacao,
  resumo: ResumoPrecificacao,
): number {
  switch (filtro) {
    case 'precificados':
      return resumo.precificados;
    case 'sem-preco':
      return resumo.pendentes;
    case 'margem-baixa':
      return resumo.margemBaixa;
    case 'sem-ficha':
      return resumo.semFicha;
    default:
      return resumo.cadastrados;
  }
}

export function mensagemContextualFiltroPrecificacao(
  filtro: FiltroPrecificacao,
  resumo: ResumoPrecificacao,
): string {
  switch (filtro) {
    case 'sem-ficha':
      return 'Comece pelos produtos sem ficha técnica. Eles ainda não podem ser precificados.';
    case 'sem-preco':
      return 'Mostrando produtos que ainda precisam de preço.';
    case 'margem-baixa':
      return 'Mostrando produtos com margem abaixo do ideal.';
    case 'precificados':
      return resumo.precificados === resumo.cadastrados && resumo.cadastrados > 0
        ? 'Todos os produtos já foram precificados. Revise periodicamente suas margens.'
        : 'Mostrando produtos já precificados.';
    case 'todos':
    default:
      if (resumo.cadastrados > 0 && resumo.precificados === resumo.cadastrados) {
        return 'Todos os produtos já foram precificados. Revise periodicamente suas margens.';
      }
      return 'Exibindo todos os produtos cadastrados.';
  }
}

export function rotuloTempoPreparoCatalogo(
  produtos: ProdutoListItem[],
  fichas: Array<{ produto_id: string; tempo_producao?: number | null }>,
): string | null {
  const tempos = produtos
    .filter((p) => p.tipo !== 'revenda' && p.tipo !== 'preparo')
    .map((p) => tempoProducaoMinutos(p, fichas.find((f) => f.produto_id === p.id)))
    .filter((t) => t > 0);

  if (tempos.length === 0) return null;
  const media = Math.round(tempos.reduce((acc, tempo) => acc + tempo, 0) / tempos.length);
  return `Tempo médio de preparo: ${media} minutos`;
}

export type StatusPrecificacaoCard = {
  label: string;
  semantico: 'neutral' | 'positive' | 'attention' | 'critical';
  cta: string;
};

export function statusPrecificacaoCard(
  produto: ProdutoPainelPrecificacao,
  saude?: ProductHealth,
): StatusPrecificacaoCard {
  if (produto.tipo !== 'revenda' && !produto.temFicha) {
    return {
      label: 'Falta ficha técnica',
      semantico: 'attention',
      cta: 'Criar ficha técnica',
    };
  }

  const preco = Number(produto.preco_venda);
  if (preco <= 0) {
    return {
      label: 'Precificação pendente',
      semantico: 'attention',
      cta: 'Precificar',
    };
  }

  if (margemNegativa(saude)) {
    return {
      label: 'Margem negativa',
      semantico: 'critical',
      cta: 'Corrigir preço',
    };
  }

  if (margemBaixa(saude)) {
    return {
      label: 'Margem baixa',
      semantico: 'attention',
      cta: 'Revisar margem',
    };
  }

  return {
    label: 'Precificado',
    semantico: 'positive',
    cta: 'Revisar precificação',
  };
}

export function filtrarProdutosPainel(
  produtosPainel: ProdutoPainelPrecificacao[],
  filtro: FiltroPrecificacao,
  busca: string,
  saudePorProduto: Map<string, ProductHealth>,
): ProdutoPainelPrecificacao[] {
  const termo = busca.toLowerCase().trim();
  const vendidos = produtosPainel.filter((p) => p.tipo !== 'preparo');
  const porBusca = termo
    ? vendidos.filter((p) => p.nome.toLowerCase().includes(termo))
    : vendidos;

  const filtrados = porBusca.filter((produto) => {
    const saude = saudePorProduto.get(produto.id);
    const precoDefinido = Number(produto.preco_venda) > 0;
    switch (filtro) {
      case 'sem-ficha':
        return produto.tipo !== 'revenda' && !produto.temFicha;
      case 'sem-preco':
        return !precoDefinido;
      case 'margem-baixa':
        return precoDefinido && margemBaixa(saude);
      case 'precificados':
        return precoDefinido;
      default:
        return true;
    }
  });

  return ordenarPorPrioridadePrecificacao(filtrados);
}

export function calcularResumoPrecificacao(
  produtosPainel: ProdutoPainelPrecificacao[],
  saudePorProduto: Map<string, ProductHealth>,
): ResumoPrecificacao {
  const vendidos = produtosPainel.filter((p) => p.tipo !== 'preparo');
  const precificados = vendidos.filter((p) => Number(p.preco_venda) > 0).length;
  const pendentes = vendidos.filter((p) => Number(p.preco_venda) === 0).length;
  const semFicha = vendidos.filter((p) => p.tipo !== 'revenda' && !p.temFicha).length;
  const margemBaixaCount = vendidos.filter((p) => {
    const saude = saudePorProduto.get(p.id);
    return Number(p.preco_venda) > 0 && margemBaixa(saude);
  }).length;

  return {
    cadastrados: vendidos.length,
    precificados,
    pendentes,
    margemBaixa: margemBaixaCount,
    semFicha,
  };
}
