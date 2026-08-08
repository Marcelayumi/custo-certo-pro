/**
 * Motor de Classificação Inteligente de produtos (pós-importação).
 *
 * Prioridade:
 * 1. Estrutura (uso como componente em outras fichas)
 * 2. Heurísticas de nome / revenda
 * 3. Fallback de baixa confiança
 *
 * Nunca persiste — apenas sugere. A UI confirma.
 * Preparado para fonte `ia` no futuro sem mudar o contrato.
 */

import { normalizarTexto } from '@/lib/importacao/texto';
import {
  nomeSugereBaseProducaoHeuristica,
  nomeSugereDoce,
  nomeSugereRevenda,
  nomeSugereSalgado,
} from '@/lib/importacao/classificacaoInteligente/heuristicasNome';
import type {
  ClassificacaoInteligenteSugerida,
  ProdutoEntradaClassificacaoInteligente,
  ResultadoClassificacaoInteligente,
  SugestaoClassificacaoInteligente,
} from '@/lib/importacao/classificacaoInteligente/tipos';

export type { ClassificacaoInteligenteSugerida, SugestaoClassificacaoInteligente };

/** Monta mapa produto → fichas que o utilizam a partir de cards do lote. */
export function montarUsoEntreProdutosDoLote(
  fichas: Array<{ nomeProduto: string; nomesComponentes: string[] }>,
): Map<string, string[]> {
  const nomesFichas = new Map(
    fichas.map((f) => [normalizarTexto(f.nomeProduto), f.nomeProduto] as const),
  );
  const usadaPor = new Map<string, string[]>();

  for (const ficha of fichas) {
    for (const comp of ficha.nomesComponentes) {
      const chaveComp = normalizarTexto(comp);
      if (!chaveComp || !nomesFichas.has(chaveComp)) continue;
      if (chaveComp === normalizarTexto(ficha.nomeProduto)) continue;
      const lista = usadaPor.get(chaveComp) ?? [];
      if (!lista.includes(ficha.nomeProduto)) lista.push(ficha.nomeProduto);
      usadaPor.set(chaveComp, lista);
    }
  }
  return usadaPor;
}

function analisarUm(
  produto: ProdutoEntradaClassificacaoInteligente,
): Omit<SugestaoClassificacaoInteligente, 'escolha'> {
  const usadoEm = [...(produto.usadoEmFichas ?? [])];
  const qtdUso = usadoEm.length;

  // —— 1. ESTRUTURA (peso máximo) ——
  if (qtdUso > 0) {
    let confianca: SugestaoClassificacaoInteligente['confianca'] = 'alta';
    let motivo =
      qtdUso === 1
        ? `Utilizado em 1 ficha técnica (${usadoEm[0]}).`
        : `Utilizado em ${qtdUso} fichas técnicas.`;

    // Embalagem de venda reduz um pouco a certeza, mas estrutura prevalece
    if (produto.possuiEmbalagem) {
      confianca = qtdUso >= 2 ? 'alta' : 'media';
      motivo += ' Possui embalagem de venda — revise se também é vendido como produto final.';
    }

    const termoBase = nomeSugereBaseProducaoHeuristica(produto.nome);
    if (termoBase) {
      motivo += ` Nome também indica preparação intermediária ("${termoBase}").`;
    }

    return {
      produtoId: produto.id,
      nome: produto.nome,
      sugestao: 'base-producao',
      confianca,
      motivo,
      usadoEmFichas: usadoEm,
      fonte: 'estrutura',
      precisaConfirmacao: confianca !== 'alta',
    };
  }

  // —— 2. REVENDA (sem ficha + nome industrial) ——
  const termoRevenda = nomeSugereRevenda(produto.nome);
  if (!produto.temFicha && termoRevenda) {
    return {
      produtoId: produto.id,
      nome: produto.nome,
      sugestao: 'revenda',
      confianca: 'alta',
      motivo: `Produto industrializado sem ficha ("${termoRevenda}").`,
      usadoEmFichas: [],
      fonte: 'heuristica-revenda',
      precisaConfirmacao: false,
    };
  }

  if (!produto.temFicha) {
    return {
      produtoId: produto.id,
      nome: produto.nome,
      sugestao: 'revenda',
      confianca: 'baixa',
      motivo: 'Sem ficha técnica — pode ser revenda ou ficha ainda não importada. Revise.',
      usadoEmFichas: [],
      fonte: 'heuristica-revenda',
      precisaConfirmacao: true,
    };
  }

  // —— 3. NOME sugere Base (sem uso estrutural) ——
  const termoBase = nomeSugereBaseProducaoHeuristica(produto.nome);
  if (termoBase) {
    return {
      produtoId: produto.id,
      nome: produto.nome,
      sugestao: 'base-producao',
      confianca: produto.possuiEmbalagem ? 'baixa' : 'media',
      motivo: `Nome indica um recheio/preparo ("${termoBase}"), mas o produto não é utilizado em outras fichas.`,
      usadoEmFichas: [],
      fonte: 'nome',
      precisaConfirmacao: true,
    };
  }

  // —— 4. DOCE / SALGADO ——
  const termoDoce = nomeSugereDoce(produto.nome);
  const termoSalgado = nomeSugereSalgado(produto.nome);

  if (termoDoce && !termoSalgado) {
    return {
      produtoId: produto.id,
      nome: produto.nome,
      sugestao: 'doce',
      confianca: 'media',
      motivo: `Nome sugere doce ("${termoDoce}"). O produto não é utilizado em outras receitas.`,
      usadoEmFichas: [],
      fonte: 'nome',
      precisaConfirmacao: true,
    };
  }

  if (termoSalgado && !termoDoce) {
    return {
      produtoId: produto.id,
      nome: produto.nome,
      sugestao: 'salgado',
      confianca: 'media',
      motivo: `Nome sugere salgado ("${termoSalgado}"). O produto não é utilizado em outras receitas.`,
      usadoEmFichas: [],
      fonte: 'nome',
      precisaConfirmacao: true,
    };
  }

  if (termoDoce && termoSalgado) {
    // Ambíguo: prioriza o termo mais específico (maior comprimento)
    const sugestao: ClassificacaoInteligenteSugerida =
      termoDoce.length >= termoSalgado.length ? 'doce' : 'salgado';
    return {
      produtoId: produto.id,
      nome: produto.nome,
      sugestao,
      confianca: 'baixa',
      motivo: 'Nome com indícios mistos de doce e salgado — revise a categoria.',
      usadoEmFichas: [],
      fonte: 'nome',
      precisaConfirmacao: true,
    };
  }

  // —— 5. Fallback ——
  return {
    produtoId: produto.id,
    nome: produto.nome,
    sugestao: 'doce',
    confianca: 'baixa',
    motivo: 'Sem evidência estrutural ou de nome forte — sugestão provisória. Revise.',
    usadoEmFichas: [],
    fonte: 'nome',
    precisaConfirmacao: true,
  };
}

/**
 * Analisa todos os produtos e devolve sugestões (nunca aplica).
 */
export function analisarClassificacaoInteligenteProdutos(
  produtos: ProdutoEntradaClassificacaoInteligente[],
): ResultadoClassificacaoInteligente {
  const sugestoes: SugestaoClassificacaoInteligente[] = produtos.map((p) => {
    const base = analisarUm(p);
    return { ...base, escolha: base.sugestao };
  });

  // Ordena: Bases com uso primeiro, depois baixa confiança
  sugestoes.sort((a, b) => {
    const score = (s: SugestaoClassificacaoInteligente) => {
      if (s.sugestao === 'base-producao' && s.usadoEmFichas.length > 0) return 0;
      if (s.confianca === 'baixa') return 1;
      if (s.confianca === 'media') return 2;
      return 3;
    };
    const d = score(a) - score(b);
    if (d !== 0) return d;
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });

  return {
    sugestoes,
    analisadoEm: new Date().toISOString(),
  };
}

/** Converte escolha da UI para tipo + categoria do catálogo (sem tocar em preços/custos). */
export function escolhaParaTipoCategoria(
  escolha: ClassificacaoInteligenteSugerida,
  tipoAtual?: string,
): {
  tipo: 'unitario' | 'receita' | 'preparo' | 'revenda';
  categoria: 'doce' | 'salgado' | null;
} {
  switch (escolha) {
    case 'base-producao':
      return { tipo: 'preparo', categoria: null };
    case 'revenda':
      return { tipo: 'revenda', categoria: null };
    case 'doce':
      return {
        tipo: tipoAtual === 'receita' ? 'receita' : 'unitario',
        categoria: 'doce',
      };
    case 'salgado':
      return {
        tipo: tipoAtual === 'receita' ? 'receita' : 'unitario',
        categoria: 'salgado',
      };
  }
}

export function rotuloClassificacaoInteligente(
  c: ClassificacaoInteligenteSugerida,
): string {
  switch (c) {
    case 'doce':
      return 'Doce';
    case 'salgado':
      return 'Salgado';
    case 'revenda':
      return 'Revenda';
    case 'base-producao':
      return 'Base para Produção';
  }
}

export function rotuloConfiancaClassificacao(
  c: SugestaoClassificacaoInteligente['confianca'],
): string {
  switch (c) {
    case 'alta':
      return 'Alta';
    case 'media':
      return 'Média';
    case 'baixa':
      return 'Baixa';
  }
}
