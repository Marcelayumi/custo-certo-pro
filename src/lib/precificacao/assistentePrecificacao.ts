import type { ProdutoListItem } from '@/lib/api/productMappers';
import type { ProductHealth, ProductHealthReport } from '@/lib/productHealth';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem } from '@/lib/formatters';
import {
  construirAnaliseCatalogo,
  type AnaliseCatalogoCompleta,
  type ProdutoAnaliseCatalogo,
} from '@/lib/relatorios/analiseCatalogo';
import { tempoProducaoMinutos } from '@/lib/precificacao/custoUnitarioComercial';
import {
  margemBaixa,
  produtoEmRiscoPrecificacao,
  type FiltroPrecificacao,
  type ProdutoPainelPrecificacao,
} from '@/lib/precificacao/painelPrecificacao';
import {
  TITULO_PENDENCIA,
  quantidadeCustoDesatualizadoSemDuplicarSemFicha,
} from '@/lib/assistente/assistenteNomenclatura';

/** Prejuízo real: margem negativa / lucro abaixo de zero (não inclui margem apertada). */
function produtoComPrejuizo(saude?: ProductHealth): boolean {
  if (!saude) return false;
  return saude.margemClassificacao === 'NEGATIVA' || saude.lucroPorUnidade < 0;
}

export type AcaoAssistenteTipo =
  | 'filtrar-sem-ficha'
  | 'filtrar-sem-preco'
  | 'filtrar-prejuizo'
  | 'filtrar-margem-baixa'
  | 'filtrar-em-risco'
  | 'filtrar-custo-desatualizado'
  | 'filtrar-custo-nao-determinado'
  | 'ir-fichas'
  | 'ir-ingredientes'
  | 'revisar-portfolio'
  | 'nenhuma';

export type AcaoAssistentePrioritaria = {
  semantico: 'positive' | 'attention' | 'critical' | 'neutral';
  titulo: string;
  mensagem: string;
  botaoRotulo?: string;
  acao: AcaoAssistenteTipo;
};

export type IndicadorInteligente = {
  id: string;
  rotulo: string;
  nomeProduto: string | null;
  valorExibicao: string;
  mensagem: string;
  semantico: 'positive' | 'attention' | 'critical' | 'neutral';
  produtoId?: string;
  filtroRelacionado?: FiltroPrecificacao;
};

export type ItemAtencaoPrecificacao = {
  id: string;
  titulo: string;
  quantidade: number;
  descricao: string;
  botaoRotulo: string;
  acao: AcaoAssistenteTipo;
  produtos: Array<{ id: string; nome: string }>;
};

export type DiagnosticoAutomatico = {
  id: string;
  semantico: 'positive' | 'attention' | 'critical' | 'neutral';
  mensagem: string;
};

export type ResumoAssistentePrecificacao = {
  semFicha: number;
  semPreco: number;
  emRisco: number;
  comPrejuizo: number;
  margemBaixa: number;
  precificados: number;
  custoDesatualizado: number;
  semTempoProducao: number;
  /** Itens cujo custo não pôde ser determinado com segurança (não usar R$ 0,00). */
  custoNaoDeterminado: number;
};

export type AssistentePrecificacaoCompleto = {
  acaoPrioritaria: AcaoAssistentePrioritaria;
  resumo: ResumoAssistentePrecificacao;
  indicadoresInteligentes: IndicadorInteligente[];
  itensAtencao: ItemAtencaoPrecificacao[];
  diagnosticos: DiagnosticoAutomatico[];
  analise: AnaliseCatalogoCompleta;
};

function plural(n: number, singular: string, pluralizado: string): string {
  return n === 1 ? singular : pluralizado;
}

export function produtoEmRisco(saude?: ProductHealth): boolean {
  return produtoEmRiscoPrecificacao(saude);
}

function calcularResumoAssistente(
  analise: AnaliseCatalogoCompleta,
  produtosPainel: ProdutoPainelPrecificacao[],
  saudePorProduto: Map<string, ProductHealth>,
  fichas: Array<{ produto_id: string; tempo_producao?: number | null }>,
): ResumoAssistentePrecificacao {
  const vendaveis = produtosPainel.filter((p) => p.tipo !== 'preparo');
  const emRisco = vendaveis.filter((p) => {
    const saude = saudePorProduto.get(p.id);
    return Number(p.preco_venda) > 0 && produtoEmRisco(saude);
  }).length;

  const semTempoProducao = vendaveis.filter((p) => {
    if (p.tipo === 'revenda' || !p.temFicha) return false;
    const ficha = fichas.find((f) => f.produto_id === p.id);
    return tempoProducaoMinutos(p, ficha) <= 0;
  }).length;

  return {
    semFicha: analise.resumo.semFicha,
    semPreco: analise.resumo.pendentes,
    emRisco,
    comPrejuizo: analise.resumo.margemNegativa,
    margemBaixa: analise.resumo.margemBaixa,
    precificados: analise.resumo.precificados,
    // Não repetir produtos sem ficha como "custo desatualizado"
    custoDesatualizado: quantidadeCustoDesatualizadoSemDuplicarSemFicha(
      analise.resumo.custoDesatualizado,
      analise.resumo.semFicha,
    ),
    semTempoProducao,
    custoNaoDeterminado: 0,
  };
}

export function calcularAcaoPrioritaria(resumo: ResumoAssistentePrecificacao): AcaoAssistentePrioritaria {
  if (resumo.comPrejuizo > 0) {
    return {
      semantico: 'critical',
      titulo: TITULO_PENDENCIA.prejuizo,
      mensagem: `Revise o preço de ${resumo.comPrejuizo} ${plural(resumo.comPrejuizo, 'produto vendido', 'produtos vendidos')} abaixo do custo.`,
      botaoRotulo: 'Corrigir agora',
      acao: 'filtrar-prejuizo',
    };
  }

  if (resumo.custoNaoDeterminado > 0) {
    return {
      semantico: 'attention',
      titulo: 'Custo não determinado',
      mensagem: `${resumo.custoNaoDeterminado} ${plural(resumo.custoNaoDeterminado, 'produto possui', 'produtos possuem')} item com custo pendente. Abra a ficha para revisar.`,
      botaoRotulo: 'Abrir ficha técnica',
      acao: 'filtrar-custo-nao-determinado',
    };
  }

  if (resumo.semFicha > 0) {
    return {
      semantico: 'attention',
      titulo: TITULO_PENDENCIA['sem-ficha'],
      mensagem: `Crie a ficha técnica de ${resumo.semFicha} ${plural(resumo.semFicha, 'produto', 'produtos')} para calcular o custo corretamente.`,
      botaoRotulo: 'Criar fichas',
      acao: 'filtrar-sem-ficha',
    };
  }

  if (resumo.custoDesatualizado > 0) {
    return {
      semantico: 'attention',
      titulo: TITULO_PENDENCIA['custo-desatualizado'],
      mensagem: `Revise os custos de ${resumo.custoDesatualizado} ${plural(resumo.custoDesatualizado, 'produto', 'produtos')} para manter a precificação confiável.`,
      botaoRotulo: 'Revisar produtos',
      acao: 'filtrar-custo-desatualizado',
    };
  }

  if (resumo.margemBaixa > 0 || resumo.emRisco > 0) {
    const qtd = Math.max(resumo.margemBaixa, resumo.emRisco);
    return {
      semantico: 'attention',
      titulo: TITULO_PENDENCIA['margem-baixa'],
      mensagem: `${qtd} ${plural(qtd, 'produto está', 'produtos estão')} com margem abaixo do ideal.`,
      botaoRotulo: 'Revisar margens',
      acao: 'filtrar-margem-baixa',
    };
  }

  // Preço é opcional nesta fase — recomendação, não prioridade bloqueante
  if (resumo.semPreco > 0) {
    return {
      semantico: 'attention',
      titulo: 'Preço ainda não definido',
      mensagem: `Você poderá definir o preço de ${resumo.semPreco} ${plural(resumo.semPreco, 'produto', 'produtos')} quando quiser.`,
      botaoRotulo: 'Definir preços',
      acao: 'filtrar-sem-preco',
    };
  }

  if (resumo.precificados > 0) {
    return {
      semantico: 'positive',
      titulo: 'Tudo saudável',
      mensagem: 'Parabéns! Todos os seus produtos precificados possuem margem saudável.',
      acao: 'nenhuma',
    };
  }

  return {
    semantico: 'neutral',
    titulo: 'Comece a precificar',
    mensagem: 'Cadastre fichas técnicas e defina preços para acompanhar a saúde do seu portfólio.',
    botaoRotulo: 'Ver produtos',
    acao: 'nenhuma',
  };
}

/** Card positivo quando o portfólio está pronto para venda. */
export function portfolioProntoParaVenda(resumo: ResumoAssistentePrecificacao): boolean {
  return (
    resumo.semFicha === 0 &&
    resumo.semPreco === 0 &&
    resumo.custoDesatualizado === 0 &&
    resumo.comPrejuizo === 0
  );
}

export function acaoPortfolioPronto(): AcaoAssistentePrioritaria {
  return {
    semantico: 'positive',
    titulo: 'Excelente!',
    mensagem:
      'Todos os produtos estão preparados para venda. Continue acompanhando seus custos para manter a rentabilidade.',
    botaoRotulo: 'Revisar produtos',
    acao: 'revisar-portfolio',
  };
}

/** Card de bloqueio exibido acima da lista quando há produtos sem ficha técnica. */
export function acaoFichasPendentes(
  resumo: ResumoAssistentePrecificacao,
): AcaoAssistentePrioritaria | null {
  if (resumo.semFicha <= 0) return null;
  return {
    semantico: 'attention',
    titulo: TITULO_PENDENCIA['sem-ficha'],
    mensagem: `Crie a ficha técnica de ${resumo.semFicha} ${plural(resumo.semFicha, 'produto', 'produtos')} para calcular o custo corretamente.`,
    botaoRotulo: 'Criar fichas',
    acao: 'filtrar-sem-ficha',
  };
}

function resolverMaiorContribuicaoFinanceira(
  destaques: AnaliseCatalogoCompleta['destaquesProdutos'],
  produtos: ProdutoListItem[],
  saudePorProduto: Map<string, ProductHealth>,
  excluirProdutoId?: string,
): { id: string; nome: string; lucro: number } | null {
  const margemLider = destaques.maiorMargem.produto;
  if (margemLider && margemLider.id !== excluirProdutoId) {
    const saudeMargem = saudePorProduto.get(margemLider.id);
    if (saudeMargem?.custoDisponivel) {
      return {
        id: margemLider.id,
        nome: margemLider.nome,
        lucro: saudeMargem.lucroPorUnidade,
      };
    }
  }

  const candidatos = produtos
    .filter((p) => p.tipo !== 'preparo' && Number(p.preco_venda) > 0)
    .map((p) => {
      const saude = saudePorProduto.get(p.id);
      if (!saude?.custoDisponivel) return null;
      return { id: p.id, nome: p.nome, lucro: saude.lucroPorUnidade };
    })
    .filter((item): item is { id: string; nome: string; lucro: number } => item !== null)
    .sort((a, b) => b.lucro - a.lucro);

  if (excluirProdutoId) {
    const alternativo = candidatos.find((item) => item.id !== excluirProdutoId);
    return alternativo ?? null;
  }

  return candidatos[0] ?? null;
}

function montarIndicadoresInteligentes(
  analise: AnaliseCatalogoCompleta,
  _report: ProductHealthReport,
  resumo: ResumoAssistentePrecificacao,
  possuiEventoImpactoAtivo: boolean,
  produtos: ProdutoListItem[],
  saudePorProduto: Map<string, ProductHealth>,
): IndicadorInteligente[] {
  const indicadores: IndicadorInteligente[] = [];
  const { destaquesProdutos } = analise;

  if (destaquesProdutos.maisLucrativo.produto) {
    indicadores.push({
      id: 'mais-lucrativo',
      rotulo: 'Produto mais lucrativo',
      nomeProduto: formatarNomeExibicao(destaquesProdutos.maisLucrativo.produto.nome),
      valorExibicao: formatarMoeda(destaquesProdutos.maisLucrativo.valor),
      mensagem: 'Este é atualmente seu produto mais rentável.',
      semantico: 'positive',
      produtoId: destaquesProdutos.maisLucrativo.produto.id,
    });
  }

  const contribuicao = resolverMaiorContribuicaoFinanceira(
    destaquesProdutos,
    produtos,
    saudePorProduto,
    destaquesProdutos.maisLucrativo.produto?.id,
  );
  if (contribuicao) {
    indicadores.push({
      id: 'maior-contribuicao',
      rotulo: 'Maior contribuição financeira',
      nomeProduto: formatarNomeExibicao(contribuicao.nome),
      valorExibicao: formatarMoeda(contribuicao.lucro),
      mensagem: 'Produto com maior lucro absoluto por unidade vendida.',
      semantico: 'positive',
      produtoId: contribuicao.id,
    });
  } else if (resumo.precificados >= 1) {
    indicadores.push({
      id: 'maior-contribuicao',
      rotulo: 'Maior contribuição financeira',
      nomeProduto: null,
      valorExibicao: '—',
      mensagem: 'Aguardando mais produtos precificados para comparação.',
      semantico: 'neutral',
    });
  }

  if (destaquesProdutos.menorMargem.comparacaoValida && destaquesProdutos.menorMargem.produto) {
    indicadores.push({
      id: 'menor-margem',
      rotulo: 'Menor margem',
      nomeProduto: formatarNomeExibicao(destaquesProdutos.menorMargem.produto.nome),
      valorExibicao: formatarPorcentagem(destaquesProdutos.menorMargem.valor),
      mensagem: 'Produto com menor margem atual do portfólio.',
      semantico: 'attention',
      produtoId: destaquesProdutos.menorMargem.produto.id,
      filtroRelacionado: 'margem-baixa',
    });
  } else if (resumo.precificados >= 1) {
    indicadores.push({
      id: 'menor-margem',
      rotulo: 'Menor margem',
      nomeProduto: null,
      valorExibicao: '—',
      mensagem: 'Aguardando mais produtos precificados para comparação.',
      semantico: 'neutral',
    });
  }

  if (!possuiEventoImpactoAtivo && resumo.custoDesatualizado > 0) {
    const afetado = analise.atencao.custoDesatualizado.find((p) => p.temFicha);
    indicadores.push({
      id: 'custo-impactado',
      rotulo: 'Custo desatualizado',
      nomeProduto: afetado ? formatarNomeExibicao(afetado.nome) : null,
      valorExibicao: String(resumo.custoDesatualizado),
      mensagem: `${resumo.custoDesatualizado} ${plural(resumo.custoDesatualizado, 'produto pode ter', 'produtos podem ter')} custo impactado por informações incompletas.`,
      semantico: 'attention',
      produtoId: afetado?.id,
      filtroRelacionado: 'custo-desatualizado',
    });
  }

  return indicadores;
}

function montarItensAtencao(
  analise: AnaliseCatalogoCompleta,
  resumo: ResumoAssistentePrecificacao,
  produtosPainel: ProdutoPainelPrecificacao[],
  saudePorProduto: Map<string, ProductHealth>,
  fichas: Array<{ produto_id: string; tempo_producao?: number | null }>,
  produtosCustoNaoDeterminado: Array<{ id: string; nome: string; nomeItem?: string }> = [],
): ItemAtencaoPrecificacao[] {
  const mapaNome = (lista: ProdutoAnaliseCatalogo[]) =>
    lista.map((p) => ({ id: p.id, nome: formatarNomeExibicao(p.nome) }));

  const semTempo = produtosPainel
    .filter((p) => {
      if (p.tipo === 'revenda' || p.tipo === 'preparo' || !p.temFicha) return false;
      const ficha = fichas.find((f) => f.produto_id === p.id);
      return tempoProducaoMinutos(p, ficha) <= 0;
    })
    .map((p) => ({ id: p.id, nome: formatarNomeExibicao(p.nome) }));

  const prejuizo = produtosPainel
    .filter((p) => Number(p.preco_venda) > 0 && produtoComPrejuizo(saudePorProduto.get(p.id)))
    .map((p) => ({ id: p.id, nome: formatarNomeExibicao(p.nome) }));

  const margemBaixaLista = produtosPainel
    .filter((p) => Number(p.preco_venda) > 0 && margemBaixa(saudePorProduto.get(p.id)))
    .map((p) => ({ id: p.id, nome: formatarNomeExibicao(p.nome) }));

  const custoDesatualizadoComFicha = analise.atencao.custoDesatualizado.filter((p) => p.temFicha);

  const itens: ItemAtencaoPrecificacao[] = [];

  if (produtosCustoNaoDeterminado.length > 0) {
    const primeiro = produtosCustoNaoDeterminado[0]!;
    const itemNome = primeiro.nomeItem ? ` (${primeiro.nomeItem})` : '';
    itens.push({
      id: 'custo-nao-determinado',
      titulo: 'Custo não determinado',
      quantidade: produtosCustoNaoDeterminado.length,
      descricao:
        produtosCustoNaoDeterminado.length === 1
          ? `${primeiro.nome} possui uma embalagem/ingrediente sem custo calculado${itemNome}. A unidade cadastrada é incompatível com a utilizada na ficha.`
          : `${produtosCustoNaoDeterminado.length} produtos possuem itens com custo pendente por incompatibilidade de unidade.`,
      botaoRotulo: 'Abrir ficha técnica',
      acao: 'filtrar-custo-nao-determinado',
      produtos: produtosCustoNaoDeterminado.map((p) => ({
        id: p.id,
        nome: formatarNomeExibicao(p.nome),
      })),
    });
  }

  if (prejuizo.length > 0) {
    itens.push({
      id: 'prejuizo',
      titulo: TITULO_PENDENCIA.prejuizo,
      quantidade: prejuizo.length,
      descricao: 'Estes produtos estão sendo vendidos abaixo do custo.',
      botaoRotulo: 'Corrigir',
      acao: 'filtrar-prejuizo',
      produtos: prejuizo,
    });
  }

  if (margemBaixaLista.length > 0) {
    itens.push({
      id: 'margem-baixa',
      titulo: TITULO_PENDENCIA['margem-baixa'],
      quantidade: margemBaixaLista.length,
      descricao: 'A margem está abaixo do ideal. Vale revisar preço ou custos.',
      botaoRotulo: 'Revisar',
      acao: 'filtrar-margem-baixa',
      produtos: margemBaixaLista,
    });
  }

  if (analise.atencao.semPreco.length > 0) {
    itens.push({
      id: 'sem-preco',
      titulo: 'Preço ainda não definido',
      quantidade: analise.atencao.semPreco.length,
      descricao: 'Você poderá definir o preço posteriormente na Central de Precificação.',
      botaoRotulo: 'Definir preços',
      acao: 'filtrar-sem-preco',
      produtos: mapaNome(analise.atencao.semPreco),
    });
  }

  if (analise.atencao.semFicha.length > 0) {
    itens.push({
      id: 'sem-ficha',
      titulo: TITULO_PENDENCIA['sem-ficha'],
      quantidade: analise.atencao.semFicha.length,
      descricao: 'Sem ficha técnica o custo não pode ser calculado com precisão.',
      botaoRotulo: 'Criar fichas',
      acao: 'filtrar-sem-ficha',
      produtos: mapaNome(analise.atencao.semFicha),
    });
  }

  if (custoDesatualizadoComFicha.length > 0) {
    itens.push({
      id: 'custo-desatualizado',
      titulo: TITULO_PENDENCIA['custo-desatualizado'],
      quantidade: custoDesatualizadoComFicha.length,
      descricao: 'Custos incompletos ou desatualizados podem distorcer a precificação.',
      botaoRotulo: 'Revisar',
      acao: 'filtrar-custo-desatualizado',
      produtos: mapaNome(custoDesatualizadoComFicha),
    });
  }

  if (semTempo.length > 0) {
    itens.push({
      id: 'sem-tempo',
      titulo: TITULO_PENDENCIA['sem-tempo'],
      quantidade: semTempo.length,
      descricao: 'Sem tempo de produção a mão de obra não entra no cálculo.',
      botaoRotulo: 'Resolver',
      acao: 'ir-fichas',
      produtos: semTempo,
    });
  }

  return itens;
}

function montarDiagnosticos(
  resumo: ResumoAssistentePrecificacao,
  analise: AnaliseCatalogoCompleta,
  possuiEventoImpactoAtivo: boolean,
): DiagnosticoAutomatico[] {
  const diagnosticos: DiagnosticoAutomatico[] = [];

  if (!possuiEventoImpactoAtivo && resumo.comPrejuizo > 0) {
    diagnosticos.push({
      id: 'revisar-precos',
      semantico: 'critical',
      mensagem: 'Alguns produtos estão sendo vendidos abaixo do custo. Revise os preços com prioridade.',
    });
  } else if (!possuiEventoImpactoAtivo && resumo.margemBaixa > 0) {
    diagnosticos.push({
      id: 'revisar-margens',
      semantico: 'attention',
      mensagem: 'Alguns produtos estão com margem abaixo do ideal. Vale revisar preço ou custos.',
    });
  }

  if (diagnosticos.length === 0 && resumo.precificados > 0 && !possuiEventoImpactoAtivo) {
    diagnosticos.push({
      id: 'saudavel',
      semantico: 'positive',
      mensagem: 'Seu portfólio está saudável. Continue acompanhando após mudanças de custo.',
    });
  }

  return diagnosticos;
}

export type CategoriaPendenciaModal = {
  id: string;
  titulo: string;
  quantidade: number;
  acao?: AcaoAssistenteTipo;
  botaoRotulo?: string;
};

export function temPendenciasPortfolio(resumo: ResumoAssistentePrecificacao): boolean {
  return (
    resumo.semFicha > 0 ||
    resumo.comPrejuizo > 0 ||
    resumo.margemBaixa > 0 ||
    resumo.custoDesatualizado > 0 ||
    resumo.semTempoProducao > 0 ||
    resumo.custoNaoDeterminado > 0
  );
}

export function listarCategoriasPendenciasModal(
  resumo: ResumoAssistentePrecificacao,
): CategoriaPendenciaModal[] {
  const categorias: CategoriaPendenciaModal[] = [
    {
      id: 'prejuizo',
      titulo: TITULO_PENDENCIA.prejuizo,
      quantidade: resumo.comPrejuizo,
      acao: 'filtrar-prejuizo',
      botaoRotulo: 'Corrigir',
    },
    {
      id: 'margem-baixa',
      titulo: TITULO_PENDENCIA['margem-baixa'],
      quantidade: resumo.margemBaixa,
      acao: 'filtrar-margem-baixa',
      botaoRotulo: 'Revisar',
    },
    {
      id: 'sem-preco',
      titulo: 'Preço ainda não definido',
      quantidade: resumo.semPreco,
      acao: 'filtrar-sem-preco',
      botaoRotulo: 'Definir preços',
    },
    {
      id: 'sem-ficha',
      titulo: TITULO_PENDENCIA['sem-ficha'],
      quantidade: resumo.semFicha,
      acao: 'filtrar-sem-ficha',
      botaoRotulo: 'Criar fichas',
    },
    {
      id: 'custo-desatualizado',
      titulo: TITULO_PENDENCIA['custo-desatualizado'],
      quantidade: resumo.custoDesatualizado,
      acao: 'filtrar-custo-desatualizado',
      botaoRotulo: 'Revisar',
    },
    {
      id: 'custo-nao-determinado',
      titulo: 'Custo não determinado',
      quantidade: resumo.custoNaoDeterminado,
      acao: 'filtrar-custo-nao-determinado',
      botaoRotulo: 'Abrir ficha técnica',
    },
    {
      id: 'sem-tempo',
      titulo: TITULO_PENDENCIA['sem-tempo'],
      quantidade: resumo.semTempoProducao,
      acao: 'ir-fichas',
      botaoRotulo: 'Resolver',
    },
  ];

  return categorias.filter((c) => c.quantidade > 0);
}

export function acaoParaFiltro(acao: AcaoAssistenteTipo): FiltroPrecificacao | null {
  switch (acao) {
    case 'filtrar-sem-ficha':
      return 'sem-ficha';
    case 'filtrar-sem-preco':
      return 'sem-preco';
    case 'filtrar-prejuizo':
      return 'prejuizo';
    case 'filtrar-margem-baixa':
      return 'margem-baixa';
    case 'filtrar-em-risco':
      return 'em-risco';
    case 'filtrar-custo-desatualizado':
      return 'custo-desatualizado';
    case 'filtrar-custo-nao-determinado':
      return 'sem-ficha'; // abre fluxo de ficha — custo pendente se resolve na ficha
    case 'ir-fichas':
      return 'sem-tempo';
    default:
      return null;
  }
}

export type ProdutoCustoNaoDeterminado = {
  id: string;
  nome: string;
  nomeItem?: string;
};

export function construirAssistentePrecificacao(input: {
  produtos: ProdutoListItem[];
  produtosPainel: ProdutoPainelPrecificacao[];
  saudePorProduto: Map<string, ProductHealth>;
  report: ProductHealthReport;
  fichas: Array<{ produto_id: string; tempo_producao?: number | null }>;
  possuiEventoImpactoAtivo?: boolean;
  /** Produtos com custo de linha não determinado (ex.: unidade incompatível). */
  produtosCustoNaoDeterminado?: ProdutoCustoNaoDeterminado[];
}): AssistentePrecificacaoCompleto {
  const analise = construirAnaliseCatalogo(input.produtos, input.saudePorProduto, input.fichas);
  const resumo = calcularResumoAssistente(
    analise,
    input.produtosPainel,
    input.saudePorProduto,
    input.fichas,
  );
  const custoNaoDeterminado = input.produtosCustoNaoDeterminado ?? [];
  resumo.custoNaoDeterminado = custoNaoDeterminado.length;

  return {
    acaoPrioritaria: calcularAcaoPrioritaria(resumo),
    resumo,
    indicadoresInteligentes: montarIndicadoresInteligentes(
      analise,
      input.report,
      resumo,
      input.possuiEventoImpactoAtivo ?? false,
      input.produtos,
      input.saudePorProduto,
    ),
    itensAtencao: montarItensAtencao(
      analise,
      resumo,
      input.produtosPainel,
      input.saudePorProduto,
      input.fichas,
      custoNaoDeterminado,
    ),
    diagnosticos: montarDiagnosticos(resumo, analise, input.possuiEventoImpactoAtivo ?? false),
    analise,
  };
}
