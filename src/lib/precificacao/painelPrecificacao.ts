import type { ProductHealth } from '@/lib/productHealth';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import { tempoProducaoMinutos } from '@/lib/precificacao/custoUnitarioComercial';
import { ordenarAlfabeticamentePorNome } from '@/lib/ui/ordenacao';

export type FiltroPrecificacao =
  | 'todos'
  | 'sem-ficha'
  | 'sem-preco'
  | 'margem-baixa'
  | 'precificados'
  | 'prejuizo'
  | 'em-risco'
  | 'custo-desatualizado'
  | 'sem-tempo';

/** Pendências exibidas no Assistente Inteligente — base para navegação futura. */
export type PendenciaAssistentePrecificacao =
  | 'sem-ficha'
  | 'sem-preco'
  | 'prejuizo'
  | 'margem-baixa'
  | 'custo-desatualizado'
  | 'sem-tempo';

export type NavegacaoAssistentePendencia = {
  pendencia: PendenciaAssistentePrecificacao;
  sequencia: number;
};

export const PENDENCIA_ASSISTENTE_PARA_FILTRO: Record<
  PendenciaAssistentePrecificacao,
  FiltroPrecificacao
> = {
  'sem-ficha': 'sem-ficha',
  'sem-preco': 'sem-preco',
  prejuizo: 'prejuizo',
  'margem-baixa': 'margem-baixa',
  'custo-desatualizado': 'custo-desatualizado',
  'sem-tempo': 'sem-tempo',
};

/** Títulos das grandes seções da página de Precificação. */
export const CLASSE_TITULO_SECAO_PRECIFICACAO = 'text-lg font-semibold text-foreground';

export type ProdutoPainelPrecificacao = ProdutoListItem & {
  temFicha: boolean;
  prioridade: number;
};

export type ResumoPrecificacao = {
  cadastrados: number;
  precificados: number;
  pendentes: number;
  margemBaixa: number;
  margemNegativa: number;
  emRisco: number;
  custoDesatualizado: number;
  semFicha: number;
};

export type IndicadorResumoPrecificacao = {
  filtro: FiltroPrecificacao;
  rotulo: string;
  semantico: 'neutral' | 'positive' | 'attention' | 'critical';
};

export const INDICADORES_RESUMO_PRECIFICACAO: IndicadorResumoPrecificacao[] = [
  { filtro: 'sem-ficha', rotulo: 'Sem ficha técnica', semantico: 'attention' },
  { filtro: 'sem-preco', rotulo: 'Sem preço', semantico: 'attention' },
  { filtro: 'em-risco', rotulo: 'Em risco', semantico: 'attention' },
  { filtro: 'prejuizo', rotulo: 'Com prejuízo', semantico: 'critical' },
  { filtro: 'margem-baixa', rotulo: 'Margem baixa', semantico: 'attention' },
  { filtro: 'precificados', rotulo: 'Precificados', semantico: 'positive' },
];

export type SemanticoIndicadorPrecificacao = IndicadorResumoPrecificacao['semantico'];

export function semanticoDoFiltroIndicador(filtro: FiltroPrecificacao): SemanticoIndicadorPrecificacao {
  const indicador = INDICADORES_RESUMO_PRECIFICACAO.find((item) => item.filtro === filtro);
  return indicador?.semantico ?? 'neutral';
}

/** Destaque suave para produtos em resolução de pendências (Assistente / lista). */
export const CLASSES_DESTAQUE_PENDENCIA_SUAVE =
  'border-[#E6D5AE] bg-[#FFF9EF] hover:border-[#D8C48D]';

export const CLASSES_DESTAQUE_PENDENCIA_SAINDO =
  'opacity-0 transition-opacity duration-300 ease-out';

/** Destaque temporário na lista — mesmas cores semânticas dos cards de indicador. */
export const CLASSES_DESTAQUE_NAVEGACAO_INDICADOR: Record<SemanticoIndicadorPrecificacao, string> = {
  positive:
    'ring-2 ring-positive-surface-foreground/55 border-positive-surface-foreground/40 bg-positive-surface/15 shadow-md',
  attention:
    'ring-2 ring-attention-surface-foreground/55 border-attention-surface-foreground/40 bg-attention-surface/15 shadow-md',
  neutral:
    'ring-2 ring-neutral-surface-foreground/55 border-neutral-surface-foreground/40 bg-neutral-surface/15 shadow-md',
  critical:
    'ring-2 ring-critical-surface-foreground/55 border-critical-surface-foreground/40 bg-critical-surface/15 shadow-md',
};

/** Mapeia filtro do indicador principal para o grupo em "Produtos que precisam de atenção". */
export const FILTRO_PARA_GRUPO_ATENCAO: Partial<Record<FiltroPrecificacao, string>> = {
  'sem-ficha': 'sem-ficha',
  'sem-preco': 'sem-preco',
  'prejuizo': 'prejuizo',
  'margem-baixa': 'margem-baixa',
  'custo-desatualizado': 'custo-desatualizado',
  'em-risco': 'margem-baixa',
};

export function resolverGrupoAtencaoPorFiltro(
  filtro: FiltroPrecificacao,
  gruposDisponiveis: string[],
): string | null {
  const preferido = FILTRO_PARA_GRUPO_ATENCAO[filtro];
  if (preferido && gruposDisponiveis.includes(preferido)) return preferido;
  if (filtro === 'em-risco' && gruposDisponiveis.includes('prejuizo')) return 'prejuizo';
  return null;
}

export function idElementoGrupoAtencao(grupoId: string): string {
  return `atencao-${grupoId}`;
}

export function idElementoProdutoPrecificacao(produtoId: string): string {
  return `produto-precificacao-${produtoId}`;
}

export function idElementoSecaoCategoriaPrecificacao(chave: GrupoCategoriaPrecificacao): string {
  return `categoria-precificacao-${chave}`;
}

/** Margem confortável para scroll até cards/categorias (cabeçalho fixo). */
export const SCROLL_MARGIN_PRECIFICACAO = 'scroll-mt-28';

/** Retorna os produtos que correspondem a um indicador, sem alterar a listagem principal. */
export function obterProdutosPorFiltroIndicador(
  produtosPainel: ProdutoPainelPrecificacao[],
  filtro: FiltroPrecificacao,
  saudePorProduto: Map<string, ProductHealth>,
  fichas: Array<{ produto_id: string }> = [],
): ProdutoPainelPrecificacao[] {
  if (filtro === 'todos') return produtosPainel;
  return filtrarProdutosPainel(produtosPainel, filtro, '', saudePorProduto, fichas);
}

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

export type GrupoCategoriaPrecificacao = 'doce' | 'salgado' | 'revenda' | 'preparo' | 'outros';

export type ProdutosAgrupadosPrecificacao = Record<GrupoCategoriaPrecificacao, ProdutoPainelPrecificacao[]>;

export function agruparProdutosPrecificacaoPorCategoria(
  produtos: ProdutoPainelPrecificacao[],
): ProdutosAgrupadosPrecificacao {
  const ordenar = (lista: ProdutoPainelPrecificacao[]) => ordenarAlfabeticamentePorNome(lista);

  return {
    doce: ordenar(
      produtos.filter(
        (p) => p.tipo !== 'revenda' && p.tipo !== 'preparo' && p.categoria === 'doce',
      ),
    ),
    salgado: ordenar(
      produtos.filter(
        (p) => p.tipo !== 'revenda' && p.tipo !== 'preparo' && p.categoria === 'salgado',
      ),
    ),
    revenda: ordenar(produtos.filter((p) => p.tipo === 'revenda')),
    preparo: ordenar(produtos.filter((p) => p.tipo === 'preparo')),
    outros: ordenar(
      produtos.filter(
        (p) => p.tipo !== 'revenda' && p.tipo !== 'preparo' && !p.categoria,
      ),
    ),
  };
}

export const SECOES_CATEGORIA_PRECIFICACAO: Array<{
  chave: GrupoCategoriaPrecificacao;
  emoji: string;
  titulo: string;
  rotuloContador?: 'produtos' | 'itens';
}> = [
  { chave: 'doce', emoji: '🍰', titulo: 'Doces' },
  { chave: 'salgado', emoji: '🥟', titulo: 'Salgados' },
  { chave: 'preparo', emoji: '🧪', titulo: 'Bases para Produção', rotuloContador: 'itens' },
  { chave: 'revenda', emoji: '🛒', titulo: 'Revenda' },
  { chave: 'outros', emoji: '📦', titulo: 'Outros' },
];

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
    case 'prejuizo':
      return resumo.margemNegativa;
    case 'em-risco':
      return resumo.emRisco;
    case 'custo-desatualizado':
      return resumo.custoDesatualizado;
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
      return 'Exibindo todos os produtos cadastrados';
  }
}

export function tituloContextoListagemPrecificacao(
  filtro: FiltroPrecificacao,
  resumo: ResumoPrecificacao,
): string | null {
  switch (filtro) {
    case 'sem-ficha':
      return 'Produtos sem ficha técnica';
    case 'sem-preco':
      return 'Produtos pendentes de precificação';
    case 'margem-baixa':
      return 'Produtos com margem abaixo do ideal';
    case 'precificados':
      return resumo.precificados === resumo.cadastrados && resumo.cadastrados > 0
        ? 'Todos os produtos já precificados'
        : 'Produtos já precificados';
    case 'todos':
    default:
      if (resumo.cadastrados > 0 && resumo.precificados === resumo.cadastrados) {
        return 'Todos os produtos já precificados';
      }
      return 'Exibindo todos os produtos cadastrados';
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
  mostrarCtaCanal: boolean;
};

export const ID_SECAO_PRECIFICACAO_CANAL = 'secao-precificacao-por-canal';

export function produtoTemCanalConfigurado(
  itens: Array<{ precoSalvo: string | number | null }>,
): boolean {
  return itens.some((item) => item.precoSalvo != null);
}

export function statusPrecificacaoCard(
  produto: ProdutoPainelPrecificacao,
  opcoes?: { temCanalConfigurado?: boolean; semTempoProducao?: boolean },
): StatusPrecificacaoCard {
  if (produto.tipo !== 'revenda' && !produto.temFicha) {
    return {
      label: 'Sem ficha técnica',
      semantico: 'attention',
      cta: 'Criar ficha técnica',
      mostrarCtaCanal: false,
    };
  }

  if (opcoes?.semTempoProducao) {
    return {
      label: 'Sem tempo de produção',
      semantico: 'attention',
      cta: 'Abrir ficha técnica',
      mostrarCtaCanal: false,
    };
  }

  const preco = Number(produto.preco_venda);
  if (preco <= 0) {
    return {
      label: 'Preço pendente',
      semantico: 'attention',
      cta: 'Definir preço',
      mostrarCtaCanal: false,
    };
  }

  if (produto.tipo === 'preparo') {
    return {
      label: 'Preço base definido',
      semantico: 'attention',
      cta: 'Revisar precificação',
      mostrarCtaCanal: false,
    };
  }

  if (opcoes?.temCanalConfigurado) {
    return {
      label: 'Pronto para vender',
      semantico: 'positive',
      cta: 'Revisar precificação',
      mostrarCtaCanal: true,
    };
  }

  return {
    label: 'Preço base definido',
    semantico: 'attention',
    cta: 'Revisar precificação',
    mostrarCtaCanal: true,
  };
}

export function produtoEmRiscoPrecificacao(saude?: ProductHealth): boolean {
  if (!saude) return false;
  return (
    saude.precoDefinido &&
    saude.custoDisponivel &&
    saude.lucroPorUnidade >= 0 &&
    saude.margemClassificacao === 'APERTADA'
  );
}

function produtoCustoDesatualizado(
  produto: ProdutoPainelPrecificacao,
  saude: ProductHealth | undefined,
  fichas: Array<{ produto_id: string }>,
): boolean {
  if (!saude) return false;
  const temFicha = produtoTemFicha(produto, fichas);
  if (produto.tipo === 'revenda') return Number(produto.custo_compra) <= 0;
  if (produto.tipo === 'preparo') return !saude.custoDisponivel;
  return produto.tipo !== 'revenda' && (!temFicha || !saude.custoDisponivel);
}

export function filtrarProdutosPainel(
  produtosPainel: ProdutoPainelPrecificacao[],
  filtro: FiltroPrecificacao,
  busca: string,
  saudePorProduto: Map<string, ProductHealth>,
  fichas: Array<{ produto_id: string }> = [],
): ProdutoPainelPrecificacao[] {
  const termo = busca.toLowerCase().trim();
  const porBusca = termo
    ? produtosPainel.filter((p) => p.nome.toLowerCase().includes(termo))
    : produtosPainel;

  const filtrados =
    filtro === 'todos'
      ? porBusca
      : porBusca.filter((produto) => {
          const saude = saudePorProduto.get(produto.id);
          const precoDefinido = Number(produto.preco_venda) > 0;
          switch (filtro) {
            case 'sem-ficha':
              return produto.tipo !== 'revenda' && !produto.temFicha;
            case 'sem-preco':
              return !precoDefinido && produto.tipo !== 'preparo';
            case 'prejuizo':
              return precoDefinido && margemNegativa(saude);
            case 'margem-baixa':
              return precoDefinido && margemBaixa(saude);
            case 'em-risco':
              return precoDefinido && produtoEmRiscoPrecificacao(saude);
            case 'custo-desatualizado':
              return produtoCustoDesatualizado(produto, saude, fichas);
            case 'sem-tempo':
              if (produto.tipo === 'revenda' || produto.tipo === 'preparo' || !produto.temFicha) {
                return false;
              }
              return (
                tempoProducaoMinutos(
                  produto,
                  fichas.find((ficha) => ficha.produto_id === produto.id),
                ) <= 0
              );
            case 'precificados':
              return precoDefinido;
            default:
              return true;
          }
        });

  return ordenarAlfabeticamentePorNome(filtrados);
}

export function calcularResumoPrecificacao(
  produtosPainel: ProdutoPainelPrecificacao[],
  saudePorProduto: Map<string, ProductHealth>,
  fichas: Array<{ produto_id: string }> = [],
): ResumoPrecificacao {
  const vendidos = produtosPainel.filter((p) => p.tipo !== 'preparo');
  const precificados = vendidos.filter((p) => Number(p.preco_venda) > 0).length;
  const pendentes = vendidos.filter((p) => Number(p.preco_venda) === 0).length;
  const semFicha = vendidos.filter((p) => p.tipo !== 'revenda' && !p.temFicha).length;
  const margemBaixaCount = vendidos.filter((p) => {
    const saude = saudePorProduto.get(p.id);
    return Number(p.preco_venda) > 0 && margemBaixa(saude);
  }).length;
  const margemNegativaCount = vendidos.filter((p) => {
    const saude = saudePorProduto.get(p.id);
    return Number(p.preco_venda) > 0 && margemNegativa(saude);
  }).length;
  const emRiscoCount = vendidos.filter((p) => {
    const saude = saudePorProduto.get(p.id);
    return Number(p.preco_venda) > 0 && produtoEmRiscoPrecificacao(saude);
  }).length;
  const custoDesatualizadoCount = vendidos.filter((p) => {
    const saude = saudePorProduto.get(p.id);
    return produtoCustoDesatualizado(p, saude, fichas);
  }).length;

  return {
    cadastrados: vendidos.length,
    precificados,
    pendentes,
    margemBaixa: margemBaixaCount,
    margemNegativa: margemNegativaCount,
    emRisco: emRiscoCount,
    custoDesatualizado: custoDesatualizadoCount,
    semFicha,
  };
}

export type ProgressoPortfolioVenda = {
  total: number;
  prontos: number;
  pendentes: number;
  percentual: number;
};

export function calcularProgressoPortfolioVenda(
  produtosPainel: ProdutoPainelPrecificacao[],
): ProgressoPortfolioVenda {
  const vendaveis = produtosPainel.filter((p) => p.tipo !== 'preparo');
  const prontos = vendaveis.filter(
    (p) => p.temFicha && Number(p.preco_venda) > 0,
  ).length;
  const total = vendaveis.length;
  return {
    total,
    prontos,
    pendentes: Math.max(0, total - prontos),
    percentual: total > 0 ? Math.round((prontos / total) * 100) : 0,
  };
}

export function fraseResumoExecutivoPortfolio(progresso: ProgressoPortfolioVenda): string {
  if (progresso.total === 0) {
    return 'Cadastre produtos para começar a preparar seu portfólio para venda.';
  }
  if (progresso.percentual === 100) {
    return 'Todos os produtos estão aptos para venda.';
  }
  if (progresso.pendentes === 1) {
    return 'Falta 1 produto para concluir toda a precificação.';
  }
  if (progresso.pendentes <= Math.max(2, Math.floor(progresso.total / 2))) {
    return `Faltam ${progresso.pendentes} produtos para concluir toda a precificação.`;
  }
  return `Seu portfólio está ${progresso.percentual}% preparado para venda.`;
}
