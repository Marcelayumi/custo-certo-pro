import type { ProdutoListItem } from '@/lib/api/productMappers';
import type { ProductHealth } from '@/lib/productHealth';
import { MARGEM_MINIMA_SAUDAVEL } from '@/lib/productHealth';
import { produtoEhProduzido, produtoEhVendavel } from '@/lib/productHealth/ProductHealthService';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem } from '@/lib/formatters';

/** Nível de avaliação exibido no Resumo do Portfólio (UI e PDF). */
export type AvaliacaoPortfolio = 'Excelente' | 'Atenção' | 'Crítico';

export type SemanticoPortfolio = 'positive' | 'attention' | 'critical';

export type PapelIndicadorPortfolio = 'maior' | 'menor';

export type AvaliacaoPortfolioResultado = {
  rotulo: AvaliacaoPortfolio;
  semantico: SemanticoPortfolio;
};

/**
 * Avaliação contextual do Resumo do Portfólio.
 * - Maior margem / maior lucro → sempre Excelente (positivo).
 * - Menor margem / menor lucro → Atenção ou Crítico; nunca verde.
 */
export function avaliarIndicadorPortfolio(
  papel: PapelIndicadorPortfolio,
  tipo: 'margem' | 'lucro',
  valor: number,
): AvaliacaoPortfolioResultado {
  if (papel === 'maior') {
    return { rotulo: 'Excelente', semantico: 'positive' };
  }

  if (tipo === 'margem') {
    if (valor < MARGEM_MINIMA_SAUDAVEL) {
      return { rotulo: 'Crítico', semantico: 'critical' };
    }
    return { rotulo: 'Atenção', semantico: 'attention' };
  }

  if (valor < 0) {
    return { rotulo: 'Crítico', semantico: 'critical' };
  }
  return { rotulo: 'Atenção', semantico: 'attention' };
}

export function avaliarValorPortfolio(
  tipo: 'margem' | 'lucro',
  valor: number,
  papel: PapelIndicadorPortfolio = 'maior',
): AvaliacaoPortfolioResultado {
  return avaliarIndicadorPortfolio(papel, tipo, valor);
}

export type FiltroAnaliseCatalogo =
  | 'todos'
  | 'produzidos'
  | 'revenda'
  | 'com-ficha'
  | 'sem-ficha'
  | 'precificados'
  | 'pendentes'
  | 'margem-baixa'
  | 'margem-negativa'
  | 'sem-categoria'
  | 'sem-custo'
  | 'categoria-doce'
  | 'categoria-salgado'
  | 'categoria-outros';

export type FiltroAtencaoNegocio = 'sem-ficha' | 'sem-preco' | 'sem-categoria' | 'custo-desatualizado';

export type CategoriaCatalogoChave = 'doce' | 'salgado' | 'outros';

export type ProdutoAnaliseCatalogo = ProdutoListItem & {
  saude: ProductHealth;
  temFicha: boolean;
};

export type ResumoCatalogo = {
  cadastrados: number;
  produzidos: number;
  revenda: number;
  comFicha: number;
  semFicha: number;
  precificados: number;
  pendentes: number;
  margemBaixa: number;
  margemNegativa: number;
  semCategoria: number;
  custoDesatualizado: number;
  prontosVenda: number;
  percentualProntos: number;
  /** Produtos vendáveis precificados com margem definida e sem prejuízo. */
  produtosLucrativos: number;
  /** Produtos vendáveis precificados com margem definida. */
  produtosComMargem: number;
  /** Média da margem % dos produtos com margem definida (null se nenhum). */
  margemMediaCatalogo: number | null;
};

export type EstatisticaCategoria = {
  chave: CategoriaCatalogoChave;
  rotulo: string;
  quantidade: number;
  margemMedia: number | null;
  faturamentoCatalogo: number;
  temMargem: boolean;
};

export type RankingsCatalogo = {
  maiorMargemMedia: EstatisticaCategoria | null;
  menorMargemMedia: EstatisticaCategoria | null;
  maiorFaturamento: EstatisticaCategoria | null;
  menorFaturamento: EstatisticaCategoria | null;
  maiorQuantidade: EstatisticaCategoria | null;
  categoriaAtencao: EstatisticaCategoria | null;
  comparacaoMargemValida: boolean;
  comparacaoFaturamentoValida: boolean;
};

export type DestaqueProduto = {
  produto: ProdutoAnaliseCatalogo | null;
  valor: number;
  comparacaoValida: boolean;
};

export type DestaquesProdutos = {
  maiorMargem: DestaqueProduto;
  menorMargem: DestaqueProduto;
  maisLucrativo: DestaqueProduto;
  menosLucrativo: DestaqueProduto;
};

export type AnaliseCatalogoCompleta = {
  resumo: ResumoCatalogo;
  porCategoria: EstatisticaCategoria[];
  rankings: RankingsCatalogo;
  destaquesProdutos: DestaquesProdutos;
  atencao: {
    semFicha: ProdutoAnaliseCatalogo[];
    semPreco: ProdutoAnaliseCatalogo[];
    semCategoria: ProdutoAnaliseCatalogo[];
    custoDesatualizado: ProdutoAnaliseCatalogo[];
  };
};

function categoriaChave(produto: ProdutoListItem): CategoriaCatalogoChave {
  if (produto.categoria === 'doce') return 'doce';
  if (produto.categoria === 'salgado') return 'salgado';
  return 'outros';
}

function rotuloCategoria(chave: CategoriaCatalogoChave): string {
  if (chave === 'doce') return 'Doces';
  if (chave === 'salgado') return 'Salgados';
  return 'Outros';
}

export function rotuloCategoriaProduto(produto: ProdutoListItem): string | null {
  if (produto.categoria === 'doce') return 'Doces';
  if (produto.categoria === 'salgado') return 'Salgados';
  if (produto.categoria) return 'Outros';
  return null;
}

export function produtoTemFicha(
  produto: ProdutoListItem,
  fichas: Array<{ produto_id: string }>,
): boolean {
  if (produto.tipo === 'revenda') return true;
  return fichas.some((f) => f.produto_id === produto.id);
}

function margemBaixa(saude: ProductHealth): boolean {
  return (
    saude.margemClassificacao === 'APERTADA' ||
    (saude.status === 'WARNING' &&
      saude.margemClassificacao !== 'INDEFINIDA' &&
      saude.margemPercentual > 0)
  );
}

function margemNegativa(saude: ProductHealth): boolean {
  return saude.margemClassificacao === 'NEGATIVA' || saude.lucroPorUnidade < 0;
}

function semCustoAtualizado(
  produto: ProdutoListItem,
  saude: ProductHealth,
  temFicha: boolean,
): boolean {
  if (produto.tipo === 'revenda') return Number(produto.custo_compra) <= 0;
  if (produto.tipo === 'preparo') return !saude.custoDisponivel;
  return produtoEhProduzido(produto.tipo) && (!temFicha || !saude.custoDisponivel);
}

function elegivelCategoria(produto: ProdutoListItem): boolean {
  return produto.tipo === 'unitario' || produto.tipo === 'receita';
}

export function filtrarProdutosCatalogo(
  itens: ProdutoAnaliseCatalogo[],
  filtro: FiltroAnaliseCatalogo,
): ProdutoAnaliseCatalogo[] {
  return itens.filter((item) => {
    const { saude, temFicha } = item;
    const preco = Number(item.preco_venda);
    switch (filtro) {
      case 'todos':
        return true;
      case 'produzidos':
        return item.tipo !== 'revenda';
      case 'revenda':
        return item.tipo === 'revenda';
      case 'com-ficha':
        return temFicha;
      case 'sem-ficha':
        return produtoEhProduzido(item.tipo) && !temFicha;
      case 'precificados':
        return produtoEhVendavel(item.tipo) && preco > 0;
      case 'pendentes':
        return produtoEhVendavel(item.tipo) && preco === 0;
      case 'margem-baixa':
        return produtoEhVendavel(item.tipo) && preco > 0 && margemBaixa(saude);
      case 'margem-negativa':
        return produtoEhVendavel(item.tipo) && preco > 0 && margemNegativa(saude);
      case 'sem-categoria':
        return elegivelCategoria(item) && !item.categoria;
      case 'sem-custo':
        return semCustoAtualizado(item, saude, temFicha);
      case 'categoria-doce':
        return item.categoria === 'doce';
      case 'categoria-salgado':
        return item.categoria === 'salgado';
      case 'categoria-outros':
        return elegivelCategoria(item) && !item.categoria;
      default:
        return true;
    }
  });
}

function calcularEstatisticasCategoria(
  itens: ProdutoAnaliseCatalogo[],
  chave: CategoriaCatalogoChave,
): EstatisticaCategoria {
  const doGrupo = itens.filter(
    (p) => elegivelCategoria(p) && categoriaChave(p) === chave,
  );
  const comMargem = doGrupo.filter(
    (p) => p.saude.margemClassificacao !== 'INDEFINIDA' && Number(p.preco_venda) > 0,
  );
  const margemMedia =
    comMargem.length > 0
      ? comMargem.reduce((acc, p) => acc + p.saude.margemPercentual, 0) / comMargem.length
      : null;
  const faturamentoCatalogo = doGrupo
    .filter((p) => produtoEhVendavel(p.tipo) && Number(p.preco_venda) > 0)
    .reduce((acc, p) => acc + Number(p.preco_venda), 0);

  return {
    chave,
    rotulo: rotuloCategoria(chave),
    quantidade: doGrupo.length,
    margemMedia,
    faturamentoCatalogo,
    temMargem: comMargem.length > 0,
  };
}

function escolherCategoria(
  categorias: EstatisticaCategoria[],
  criterio: 'margem' | 'faturamento' | 'quantidade',
  maior: boolean,
  excluirChave?: CategoriaCatalogoChave,
): EstatisticaCategoria | null {
  const comDados = categorias.filter((c) => {
    if (c.quantidade === 0) return false;
    if (excluirChave && c.chave === excluirChave) return false;
    if (criterio === 'margem') return c.temMargem;
    if (criterio === 'faturamento') return c.faturamentoCatalogo > 0;
    return true;
  });

  if (comDados.length === 0) return null;
  if (!maior && comDados.length < 2) return null;

  return [...comDados].sort((a, b) => {
    if (criterio === 'margem') {
      const ma = a.margemMedia ?? 0;
      const mb = b.margemMedia ?? 0;
      return maior ? mb - ma : ma - mb;
    }
    if (criterio === 'faturamento') {
      return maior
        ? b.faturamentoCatalogo - a.faturamentoCatalogo
        : a.faturamentoCatalogo - b.faturamentoCatalogo;
    }
    return maior ? b.quantidade - a.quantidade : a.quantidade - b.quantidade;
  })[0];
}

function contarComparaveisMargem(categorias: EstatisticaCategoria[]): number {
  return categorias.filter((c) => c.quantidade > 0 && c.temMargem).length;
}

function contarComparaveisFaturamento(categorias: EstatisticaCategoria[]): number {
  return categorias.filter((c) => c.quantidade > 0 && c.faturamentoCatalogo > 0).length;
}

function escolherCategoriaAtencao(categorias: EstatisticaCategoria[]): EstatisticaCategoria | null {
  const comMargem = categorias.filter((c) => c.quantidade > 0 && c.temMargem && c.margemMedia != null);
  if (comMargem.length === 0) return null;
  return [...comMargem].sort((a, b) => (a.margemMedia ?? 0) - (b.margemMedia ?? 0))[0];
}

function elegiveisMargem(itens: ProdutoAnaliseCatalogo[]): ProdutoAnaliseCatalogo[] {
  return itens.filter(
    (p) =>
      produtoEhVendavel(p.tipo) &&
      Number(p.preco_venda) > 0 &&
      p.saude.margemClassificacao !== 'INDEFINIDA',
  );
}

function elegiveisLucro(itens: ProdutoAnaliseCatalogo[]): ProdutoAnaliseCatalogo[] {
  return itens.filter(
    (p) => produtoEhVendavel(p.tipo) && Number(p.preco_venda) > 0 && p.saude.custoDisponivel,
  );
}

function calcularDestaqueProduto(
  elegiveis: ProdutoAnaliseCatalogo[],
  maior: boolean,
  valorDe: (p: ProdutoAnaliseCatalogo) => number,
): DestaqueProduto {
  const comparacaoValida = elegiveis.length >= 2;
  if (!comparacaoValida) {
    return { produto: null, valor: 0, comparacaoValida: false };
  }

  // Ordena do extremo desejado para o oposto; o destaque é sempre o primeiro.
  const ordenados = [...elegiveis].sort((a, b) =>
    maior ? valorDe(b) - valorDe(a) : valorDe(a) - valorDe(b),
  );

  const produto = ordenados[0];
  return {
    produto,
    valor: valorDe(produto),
    comparacaoValida: true,
  };
}

function calcularDestaquesProdutos(vendaveis: ProdutoAnaliseCatalogo[]): DestaquesProdutos {
  const margem = elegiveisMargem(vendaveis);
  const lucro = elegiveisLucro(vendaveis);

  return {
    maiorMargem: calcularDestaqueProduto(margem, true, (p) => p.saude.margemPercentual),
    menorMargem: calcularDestaqueProduto(margem, false, (p) => p.saude.margemPercentual),
    maisLucrativo: calcularDestaqueProduto(lucro, true, (p) => p.saude.lucroPorUnidade),
    menosLucrativo: calcularDestaqueProduto(lucro, false, (p) => p.saude.lucroPorUnidade),
  };
}

export function construirAnaliseCatalogo(
  produtos: ProdutoListItem[],
  saudePorProduto: Map<string, ProductHealth>,
  fichas: Array<{ produto_id: string }>,
): AnaliseCatalogoCompleta {
  const itens: ProdutoAnaliseCatalogo[] = produtos.map((produto) => {
    const saude = saudePorProduto.get(produto.id)!;
    return {
      ...produto,
      saude,
      temFicha: produtoTemFicha(produto, fichas),
    };
  });

  const vendaveis = itens.filter((p) => produtoEhVendavel(p.tipo));
  const produzidos = itens.filter((p) => p.tipo !== 'revenda');
  const prontosVenda = vendaveis.filter((p) => p.saude.prontoParaPrecificacao).length;

  const comMargemDefinida = vendaveis.filter(
    (p) => Number(p.preco_venda) > 0 && p.saude.margemClassificacao !== 'INDEFINIDA',
  );
  const produtosLucrativos = comMargemDefinida.filter((p) => !margemNegativa(p.saude)).length;
  const margemMediaCatalogo =
    comMargemDefinida.length > 0
      ? comMargemDefinida.reduce((acc, p) => acc + p.saude.margemPercentual, 0) /
        comMargemDefinida.length
      : null;

  const resumo: ResumoCatalogo = {
    cadastrados: produtos.length,
    produzidos: produzidos.length,
    revenda: itens.filter((p) => p.tipo === 'revenda').length,
    comFicha: itens.filter((p) => p.temFicha).length,
    semFicha: itens.filter((p) => produtoEhProduzido(p.tipo) && !p.temFicha).length,
    precificados: vendaveis.filter((p) => Number(p.preco_venda) > 0).length,
    pendentes: vendaveis.filter((p) => Number(p.preco_venda) === 0).length,
    margemBaixa: vendaveis.filter((p) => Number(p.preco_venda) > 0 && margemBaixa(p.saude)).length,
    margemNegativa: vendaveis.filter((p) => Number(p.preco_venda) > 0 && margemNegativa(p.saude)).length,
    semCategoria: itens.filter((p) => elegivelCategoria(p) && !p.categoria).length,
    custoDesatualizado: itens.filter((p) => semCustoAtualizado(p, p.saude, p.temFicha)).length,
    prontosVenda,
    percentualProntos: vendaveis.length > 0 ? (prontosVenda / vendaveis.length) * 100 : 0,
    produtosLucrativos,
    produtosComMargem: comMargemDefinida.length,
    margemMediaCatalogo,
  };

  const porCategoria: EstatisticaCategoria[] = (
    ['doce', 'salgado', 'outros'] as CategoriaCatalogoChave[]
  ).map((chave) => calcularEstatisticasCategoria(itens, chave));

  const maiorMargemMedia = escolherCategoria(porCategoria, 'margem', true);
  const maiorFaturamento = escolherCategoria(porCategoria, 'faturamento', true);

  const rankings: RankingsCatalogo = {
    maiorMargemMedia,
    menorMargemMedia: escolherCategoria(
      porCategoria,
      'margem',
      false,
      maiorMargemMedia?.chave,
    ),
    maiorFaturamento,
    menorFaturamento: escolherCategoria(
      porCategoria,
      'faturamento',
      false,
      maiorFaturamento?.chave,
    ),
    maiorQuantidade: escolherCategoria(porCategoria, 'quantidade', true),
    categoriaAtencao: escolherCategoriaAtencao(porCategoria),
    comparacaoMargemValida: contarComparaveisMargem(porCategoria) >= 2,
    comparacaoFaturamentoValida: contarComparaveisFaturamento(porCategoria) >= 2,
  };

  const destaquesProdutos = calcularDestaquesProdutos(vendaveis);

  const atencao = {
    semFicha: itens.filter((p) => produtoEhProduzido(p.tipo) && !p.temFicha),
    semPreco: vendaveis.filter((p) => Number(p.preco_venda) === 0),
    semCategoria: itens.filter((p) => elegivelCategoria(p) && !p.categoria),
    custoDesatualizado: itens.filter((p) => semCustoAtualizado(p, p.saude, p.temFicha)),
  };

  return {
    resumo,
    porCategoria,
    rankings,
    destaquesProdutos,
    atencao,
  };
}

export function filtroAtencaoParaCatalogo(filtro: FiltroAtencaoNegocio): FiltroAnaliseCatalogo {
  if (filtro === 'sem-preco') return 'pendentes';
  if (filtro === 'custo-desatualizado') return 'sem-custo';
  return filtro;
}

export function rotuloFiltroCatalogo(filtro: FiltroAnaliseCatalogo): string {
  const mapa: Record<FiltroAnaliseCatalogo, string> = {
    todos: 'Todos os produtos',
    produzidos: 'Produtos produzidos',
    revenda: 'Produtos de revenda',
    'com-ficha': 'Com ficha técnica',
    'sem-ficha': 'Sem ficha técnica',
    precificados: 'Precificados',
    pendentes: 'Aguardando precificação',
    'margem-baixa': 'Margem abaixo do ideal',
    'margem-negativa': 'Margem negativa',
    'sem-categoria': 'Sem categoria',
    'sem-custo': 'Custo desatualizado',
    'categoria-doce': 'Doces',
    'categoria-salgado': 'Salgados',
    'categoria-outros': 'Outros',
  };
  return mapa[filtro];
}

export function formatarValorRanking(tipo: 'margem' | 'lucro', valor: number): string {
  if (tipo === 'margem') return formatarPorcentagem(valor);
  return formatarMoeda(valor);
}

export function rotuloStatusPendencia(
  tipo: FiltroAtencaoNegocio,
): string {
  if (tipo === 'sem-ficha') return 'Ficha técnica pendente';
  if (tipo === 'sem-preco') return 'Preço pendente';
  if (tipo === 'sem-categoria') return 'Categoria pendente';
  return 'Custo desatualizado';
}

export function nomeProdutoDestaque(produto: ProdutoAnaliseCatalogo | null): string {
  if (!produto) return '—';
  return formatarNomeExibicao(produto.nome);
}
