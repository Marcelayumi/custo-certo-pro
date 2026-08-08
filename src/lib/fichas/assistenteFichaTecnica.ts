import {
  contarNaturezasAssistente,
  deduplicarItensAssistente,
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

export type PendenciaAssistenteFichaId =
  | 'sem-ficha'
  | 'sem-embalagem'
  | 'outros'
  | 'sem-rendimento'
  | 'bases-nao-utilizadas'
  | 'revisar-unidade';

export type ProdutoAssistenteFicha = {
  id: string;
  tipo: string;
  temFicha: boolean;
  categoria?: string | null;
  possuiEmbalagem?: boolean;
  rendimento?: number | null;
  unidade_rendimento?: string | null;
  /** Incompatibilidade dimensional detectada (atenção, não bloqueio). */
  temUnidadeIncompativel?: boolean;
};

export type InputAssistenteFichaTecnica = {
  produtos: ProdutoAssistenteFicha[];
  /** IDs de bases (preparo) referenciadas em alguma ficha. */
  preparosUtilizadosIds?: ReadonlySet<string>;
};

export type ContagensAssistenteFicha = {
  semFicha: number;
  semEmbalagem: number;
  outros: number;
  semRendimento: number;
  basesNaoUtilizadas: number;
  revisarUnidade: number;
  total: number;
  configurados: number;
  percentual: number;
  totalPreparosComFicha: number;
  idsSemFicha: string[];
  idsSemEmbalagem: string[];
  idsOutros: string[];
  idsSemRendimento: string[];
  idsBasesNaoUtilizadas: string[];
  idsRevisarUnidade: string[];
};

function plural(quantidade: number, singular: string, pluralForm: string): string {
  return quantidade === 1 ? singular : pluralForm;
}

function rendimentoInformado(produto: ProdutoAssistenteFicha): boolean {
  return Number(produto.rendimento) > 0 && !!produto.unidade_rendimento;
}

function isProdutoOutros(produto: ProdutoAssistenteFicha): boolean {
  return (produto.tipo === 'unitario' || produto.tipo === 'receita') && !produto.categoria;
}

export function calcularContagensAssistenteFicha(
  input: InputAssistenteFichaTecnica,
): ContagensAssistenteFicha {
  const idsSemFicha: string[] = [];
  const idsSemEmbalagem: string[] = [];
  const idsOutros: string[] = [];
  const idsSemRendimento: string[] = [];
  const idsBasesNaoUtilizadas: string[] = [];
  const idsRevisarUnidade: string[] = [];
  const preparosUtilizados = input.preparosUtilizadosIds;
  let totalPreparosComFicha = 0;

  for (const produto of input.produtos) {
    if (isProdutoOutros(produto)) {
      idsOutros.push(produto.id);
    }

    if (!produto.temFicha) {
      idsSemFicha.push(produto.id);
      continue;
    }

    if (produto.tipo === 'preparo') {
      totalPreparosComFicha += 1;
    }

    if (produto.possuiEmbalagem === false) {
      idsSemEmbalagem.push(produto.id);
    }

    if (produto.temUnidadeIncompativel) {
      idsRevisarUnidade.push(produto.id);
    }

    if (produto.tipo === 'preparo' && !rendimentoInformado(produto)) {
      idsSemRendimento.push(produto.id);
    }

    if (
      produto.tipo === 'preparo' &&
      preparosUtilizados &&
      !preparosUtilizados.has(produto.id)
    ) {
      idsBasesNaoUtilizadas.push(produto.id);
    }
  }

  const total = input.produtos.length;
  const configurados = total - idsSemFicha.length;
  const percentual = total > 0 ? Math.round((configurados / total) * 100) : 0;

  return {
    semFicha: idsSemFicha.length,
    semEmbalagem: idsSemEmbalagem.length,
    outros: idsOutros.length,
    semRendimento: idsSemRendimento.length,
    basesNaoUtilizadas: idsBasesNaoUtilizadas.length,
    revisarUnidade: idsRevisarUnidade.length,
    total,
    configurados,
    percentual,
    totalPreparosComFicha,
    idsSemFicha,
    idsSemEmbalagem,
    idsOutros,
    idsSemRendimento,
    idsBasesNaoUtilizadas,
    idsRevisarUnidade,
  };
}

/** Conquistas só quando a condição é 100% verdadeira no módulo Ficha. */
export function montarConquistasAssistenteFicha(
  contagens: ContagensAssistenteFicha,
): ConquistaAssistenteCatalogo[] {
  const candidatas: ConquistaAssistenteCatalogo[] = [];

  if (contagens.total > 0 && contagens.semFicha === 0) {
    candidatas.push({
      id: 'todas-com-ficha',
      texto: 'Todos os produtos possuem ficha técnica.',
      prioridade: 10,
      modulo: 'ficha-tecnica',
    });
  }

  if (
    contagens.totalPreparosComFicha > 0 &&
    contagens.semRendimento === 0
  ) {
    candidatas.push({
      id: 'rendimento-completo',
      texto: 'Todas as fichas de base possuem rendimento.',
      prioridade: 20,
      modulo: 'ficha-tecnica',
    });
  }

  if (contagens.configurados > 0 && contagens.revisarUnidade === 0) {
    candidatas.push({
      id: 'sem-divergencia-unidade',
      texto: 'Nenhuma divergência de unidade encontrada.',
      prioridade: 30,
      modulo: 'ficha-tecnica',
    });
  }

  if (contagens.configurados > 0 && contagens.semEmbalagem === 0) {
    candidatas.push({
      id: 'embalagens-ok',
      texto: 'Todas as fichas possuem embalagem cadastrada.',
      prioridade: 40,
      modulo: 'ficha-tecnica',
    });
  }

  return priorizarConquistasAssistente(candidatas);
}

export function construirAssistenteFichaTecnica(
  input: InputAssistenteFichaTecnica,
): ResumoAssistenteCatalogo {
  const contagens = calcularContagensAssistenteFicha(input);
  const itens: PendenciaAssistenteCatalogo[] = [];

  // —— PENDÊNCIAS ——
  if (contagens.semFicha > 0) {
    itens.push({
      id: 'sem-ficha',
      natureza: 'pendencia',
      severidade: 'critical',
      modulo: 'ficha-tecnica',
      quantidade: contagens.semFicha,
      rotuloQuantidade: rotuloQuantidadePendencia(
        contagens.semFicha,
        'produto',
        'produtos',
      ),
      texto:
        contagens.semFicha === 1
          ? '1 produto sem ficha técnica'
          : `${contagens.semFicha} produtos sem ficha técnica`,
      tituloModal: TITULO_PENDENCIA['sem-ficha'],
      justificativa:
        'Sem ficha técnica o CustoCerto não consegue calcular o custo de produção.',
      ctaRotulo: 'Criar fichas',
      exibirNoResumo: true,
    });
  }

  if (contagens.semRendimento > 0) {
    itens.push({
      id: 'sem-rendimento',
      natureza: 'pendencia',
      severidade: 'critical',
      modulo: 'ficha-tecnica',
      quantidade: contagens.semRendimento,
      rotuloQuantidade: rotuloQuantidadePendencia(contagens.semRendimento, 'ficha', 'fichas'),
      texto:
        contagens.semRendimento === 1
          ? '1 ficha sem rendimento informado'
          : `${contagens.semRendimento} fichas sem rendimento informado`,
      tituloModal: TITULO_PENDENCIA['sem-rendimento'],
      justificativa:
        'Sem rendimento o CustoCerto não calcula o custo unitário da base para produção.',
      ctaRotulo: 'Definir rendimento',
      exibirNoResumo: true,
    });
  }

  // —— RECOMENDAÇÕES ——
  if (contagens.semEmbalagem > 0) {
    itens.push({
      id: 'sem-embalagem',
      natureza: 'recomendacao',
      severidade: 'attention',
      modulo: 'ficha-tecnica',
      quantidade: contagens.semEmbalagem,
      rotuloQuantidade: rotuloQuantidadePendencia(contagens.semEmbalagem, 'ficha', 'fichas'),
      texto:
        contagens.semEmbalagem === 1
          ? '1 ficha sem embalagem cadastrada'
          : `${contagens.semEmbalagem} fichas sem embalagem cadastrada`,
      tituloModal: TITULO_PENDENCIA['sem-embalagem'],
      justificativa:
        'Incluir a embalagem fecha o custo completo do produto e evita surpresas na precificação.',
      ctaRotulo: 'Adicionar embalagem',
      exibirNoResumo: true,
    });
  }

  if (contagens.revisarUnidade > 0) {
    itens.push({
      id: 'revisar-unidade',
      natureza: 'recomendacao',
      severidade: 'attention',
      modulo: 'ficha-tecnica',
      quantidade: contagens.revisarUnidade,
      rotuloQuantidade: rotuloQuantidadePendencia(contagens.revisarUnidade, 'ficha', 'fichas'),
      texto:
        contagens.revisarUnidade === 1
          ? 'Verificar unidade utilizada'
          : `${contagens.revisarUnidade} fichas: verificar unidade utilizada`,
      tituloModal: TITULO_PENDENCIA['revisar-unidade'],
      justificativa:
        'Enquanto essa divergência existir, o custo da embalagem/ingrediente fica pendente e não é assumido automaticamente.',
      ctaRotulo: 'Abrir ficha técnica',
      exibirNoResumo: true,
    });
  }

  if (contagens.basesNaoUtilizadas > 0) {
    itens.push({
      id: 'bases-nao-utilizadas',
      natureza: 'recomendacao',
      severidade: 'attention',
      modulo: 'ficha-tecnica',
      quantidade: contagens.basesNaoUtilizadas,
      rotuloQuantidade: rotuloQuantidadePendencia(
        contagens.basesNaoUtilizadas,
        'base',
        'bases',
      ),
      texto:
        contagens.basesNaoUtilizadas === 1
          ? '1 base para produção ainda não utilizada'
          : `${contagens.basesNaoUtilizadas} bases para produção ainda não utilizadas`,
      tituloModal: TITULO_PENDENCIA['bases-nao-utilizadas'],
      justificativa:
        'Bases sem uso podem indicar composição incompleta ou cadastro que ainda não entrou em nenhum produto.',
      ctaRotulo: 'Ver bases sem uso',
      exibirNoResumo: false,
    });
  }

  const pendencias = deduplicarItensAssistente(itens);
  const contagensNatureza = contarNaturezasAssistente(pendencias);
  const conquistas = montarConquistasAssistenteFicha(contagens);
  const possuiItens = pendencias.length > 0;
  const possuiPendenciasObrigatorias = contagensNatureza.pendencias > 0;

  const progresso =
    contagens.total > 0
      ? {
          percentual: contagens.percentual,
          rotulo: `${contagens.percentual}% dos produtos já possuem ficha técnica.`,
          detalhe: `${contagens.configurados} de ${contagens.total} ${plural(
            contagens.total,
            'produto com ficha',
            'produtos com ficha',
          )}.`,
        }
      : undefined;

  let mensagemPrincipal: string;
  if (contagens.total === 0) {
    mensagemPrincipal =
      'Cadastre produtos produzidos para montar fichas técnicas e liberar a precificação.';
  } else if (!possuiItens && conquistas.length > 0) {
    mensagemPrincipal = 'As fichas técnicas estão organizadas. Continue acompanhando a qualidade dos dados.';
  } else if (!possuiItens) {
    mensagemPrincipal = MENSAGEM_RESUMO_ASSISTENTE.excelente;
  } else if (possuiPendenciasObrigatorias) {
    mensagemPrincipal = MENSAGEM_RESUMO_ASSISTENTE.atencao;
  } else {
    mensagemPrincipal =
      'Recomendações inteligentes para melhorar a qualidade dos dados das fichas.';
  }

  return {
    semantico: possuiItens ? 'attention' : 'positive',
    titulo: TITULO_ASSISTENTE,
    tituloModal: possuiPendenciasObrigatorias
      ? 'Resolver pendências'
      : 'Recomendações',
    mensagemPrincipal,
    pendencias,
    conquistas,
    progresso,
    contagemPendencias: contagensNatureza.pendencias,
    contagemRecomendacoes: contagensNatureza.recomendacoes,
    contagemConquistas: conquistas.length,
  };
}
