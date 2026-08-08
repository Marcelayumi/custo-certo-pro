import {
  priorizarConquistasAssistente,
  rotuloQuantidadePendencia,
  type ConquistaAssistenteCatalogo,
  type PendenciaAssistenteCatalogo,
  type ResumoAssistenteCatalogo,
} from '@/lib/assistente/assistenteCatalogo';
import {
  MENSAGEM_RESUMO_ASSISTENTE,
  TITULO_ASSISTENTE,
  TITULO_PENDENCIA,
} from '@/lib/assistente/assistenteNomenclatura';

export type PendenciaAssistenteProdutosId =
  | 'em-risco'
  | 'sem-ficha'
  | 'sem-preco'
  | 'outros';

export type PendenciaAssistenteProdutos = PendenciaAssistenteCatalogo & {
  id: PendenciaAssistenteProdutosId;
  prioridade: 'alta' | 'importante' | 'recomendacao';
  exibirNoResumo: boolean;
  justificativa: string;
};

export type ResumoAssistenteProdutos = ResumoAssistenteCatalogo & {
  pendencias: PendenciaAssistenteProdutos[];
};

export type InputAssistenteProdutos = {
  produtosEmRisco: number;
  produtosSemFicha: number;
  produtosSemPreco: number;
  produtosOutros: number;
  totalProdutos: number;
};

function pluralProduto(quantidade: number): string {
  return quantidade === 1 ? 'produto' : 'produtos';
}

function rotuloQuantidade(quantidade: number): string {
  return rotuloQuantidadePendencia(quantidade, 'produto', 'produtos');
}

/** Itens do card: pendências obrigatórias + recomendações do módulo Produtos. */
export function pendenciasResumoCard(
  resumo: ResumoAssistenteProdutos,
): PendenciaAssistenteProdutos[] {
  return resumo.pendencias.filter((p) => p.exibirNoResumo);
}

/** Conquistas só quando a condição é 100% verdadeira no módulo Produtos. */
export function montarConquistasAssistenteProdutos(
  input: InputAssistenteProdutos,
): ConquistaAssistenteCatalogo[] {
  if (input.totalProdutos <= 0) return [];

  const candidatas: ConquistaAssistenteCatalogo[] = [];

  if (input.produtosSemFicha === 0) {
    candidatas.push({
      id: 'todas-com-ficha',
      texto: 'Todos os produtos possuem ficha técnica.',
      prioridade: 10,
      modulo: 'produtos',
    });
  }

  if (input.produtosOutros === 0) {
    candidatas.push({
      id: 'categorias-organizadas',
      texto: 'Nenhum produto classificado como "Outros".',
      prioridade: 20,
      modulo: 'produtos',
    });
  }

  if (input.produtosEmRisco === 0) {
    candidatas.push({
      id: 'sem-risco-prejuizo',
      texto: 'Nenhum produto com risco de prejuízo.',
      prioridade: 30,
      modulo: 'produtos',
    });
  }

  if (input.produtosSemPreco === 0) {
    candidatas.push({
      id: 'todos-com-preco',
      texto: 'Todos os produtos possuem preço.',
      prioridade: 40,
      modulo: 'produtos',
    });
  }

  return priorizarConquistasAssistente(candidatas);
}

export function construirAssistenteProdutos(
  input: InputAssistenteProdutos,
): ResumoAssistenteProdutos {
  const pendencias: PendenciaAssistenteProdutos[] = [];

  // —— PENDÊNCIAS ——
  if (input.produtosEmRisco > 0) {
    pendencias.push({
      id: 'em-risco',
      natureza: 'pendencia',
      severidade: 'critical',
      modulo: 'produtos',
      prioridade: 'alta',
      exibirNoResumo: true,
      quantidade: input.produtosEmRisco,
      rotuloQuantidade: rotuloQuantidade(input.produtosEmRisco),
      texto:
        input.produtosEmRisco === 1
          ? '1 produto com risco de prejuízo'
          : `${input.produtosEmRisco} ${pluralProduto(input.produtosEmRisco)} com risco de prejuízo`,
      tituloModal: TITULO_PENDENCIA['em-risco'],
      justificativa:
        'Estão sendo vendidos com prejuízo ou com margem abaixo do ideal. Ajustar o preço protege o resultado do negócio.',
      ctaRotulo: 'Revisar preços',
    });
  }

  if (input.produtosSemFicha > 0) {
    pendencias.push({
      id: 'sem-ficha',
      natureza: 'pendencia',
      severidade: 'critical',
      modulo: 'produtos',
      prioridade: 'importante',
      exibirNoResumo: true,
      quantidade: input.produtosSemFicha,
      rotuloQuantidade: rotuloQuantidade(input.produtosSemFicha),
      texto:
        input.produtosSemFicha === 1
          ? '1 produto sem ficha técnica'
          : `${input.produtosSemFicha} ${pluralProduto(input.produtosSemFicha)} sem ficha técnica`,
      tituloModal: TITULO_PENDENCIA['sem-ficha'],
      justificativa:
        'Sem ficha técnica o CustoCerto não consegue calcular o custo real do produto.',
      ctaRotulo: 'Criar fichas',
    });
  }

  // —— RECOMENDAÇÕES ——
  if (input.produtosSemPreco > 0) {
    pendencias.push({
      id: 'sem-preco',
      natureza: 'recomendacao',
      severidade: 'attention',
      modulo: 'produtos',
      prioridade: 'recomendacao',
      exibirNoResumo: true,
      quantidade: input.produtosSemPreco,
      rotuloQuantidade: rotuloQuantidade(input.produtosSemPreco),
      texto:
        input.produtosSemPreco === 1
          ? 'Preço ainda não definido'
          : `${input.produtosSemPreco} produtos com preço ainda não definido`,
      tituloModal: TITULO_PENDENCIA['sem-preco'],
      justificativa:
        'Você poderá definir o preço posteriormente na Central de Precificação.',
      ctaRotulo: 'Ir para Precificação',
    });
  }

  if (input.produtosOutros > 0) {
    pendencias.push({
      id: 'outros',
      natureza: 'recomendacao',
      severidade: 'attention',
      modulo: 'produtos',
      prioridade: 'recomendacao',
      exibirNoResumo: true,
      quantidade: input.produtosOutros,
      rotuloQuantidade: rotuloQuantidade(input.produtosOutros),
      texto:
        input.produtosOutros === 1
          ? 'Alguns produtos ainda estão classificados como "Outros"'
          : `${input.produtosOutros} produtos ainda estão classificados como "Outros"`,
      tituloModal: TITULO_PENDENCIA.outros,
      justificativa: 'Categorias ajudam a organizar relatórios e análises.',
      ctaRotulo: 'Organizar categorias',
    });
  }

  const conquistas = montarConquistasAssistenteProdutos(input);
  const possuiItens = pendencias.length > 0;
  const possuiCritico = input.produtosEmRisco > 0;
  const possuiPendenciaObrigatoria =
    input.produtosEmRisco > 0 || input.produtosSemFicha > 0;

  return {
    semantico: possuiItens ? 'attention' : 'positive',
    titulo: TITULO_ASSISTENTE,
    tituloModal: possuiPendenciaObrigatoria
      ? 'Resolver pendências do catálogo'
      : 'Recomendações do catálogo',
    mensagemPrincipal: possuiItens
      ? possuiCritico
        ? MENSAGEM_RESUMO_ASSISTENTE.critico
        : possuiPendenciaObrigatoria
          ? MENSAGEM_RESUMO_ASSISTENTE.atencao
          : 'Recomendações para melhorar a organização do catálogo.'
      : input.totalProdutos === 0
        ? 'Cadastre seus produtos para o Assistente acompanhar a saúde do catálogo.'
        : conquistas.length > 0
          ? 'O catálogo está organizado. Continue acompanhando os indicadores.'
          : MENSAGEM_RESUMO_ASSISTENTE.excelente,
    pendencias,
    conquistas,
    contagemPendencias: pendencias.filter((p) => p.natureza !== 'recomendacao').length,
    contagemRecomendacoes: pendencias.filter((p) => p.natureza === 'recomendacao').length,
    contagemConquistas: conquistas.length,
  };
}

export { rotuloQuantidade };
