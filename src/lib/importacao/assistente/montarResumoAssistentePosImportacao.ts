/**
 * Resumo pós-importação: Pendências (obrigatórias) vs Recomendações.
 * Toda pendência traz título, justificativa e CTA — sem avisos órfãos.
 */

import { montarApresentacaoCard } from '@/lib/importacao/lote/apresentacaoRevisaoFicha';
import type { FichaLoteCard } from '@/lib/importacao/lote/tiposLote';
import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';
import {
  priorizarConquistasAssistente,
  type ConquistaAssistenteCatalogo,
} from '@/lib/assistente/assistenteCatalogo';

export type ItemResumoPosImportacao = {
  id: string;
  texto: string;
  justificativa: string;
  ctaRotulo: string;
  /** Destino semântico do CTA (a UI resolve a navegação). */
  ctaAcao:
    | 'revisar-ingredientes'
    | 'revisar-fichas'
    | 'abrir-ficha'
    | 'continuar'
    | 'resolver-compra'
    | 'definir-tempo';
  natureza: 'pendencia' | 'recomendacao';
  /** Nome do produto quando a pendência é específica de uma ficha. */
  nomeProduto?: string;
};

export type ResumoAssistentePosImportacao = {
  pendencias: ItemResumoPosImportacao[];
  recomendacoes: ItemResumoPosImportacao[];
  conquistas: ConquistaAssistenteCatalogo[];
};

type Contadores = {
  rendimentoAusente: number;
  rendimentoAmbiguo: number;
  insumoInexistente: number;
  campoObrigatorio: number;
  valorInvalido: number;
  unidadeNaoDefinida: number;
  quantidadeInvalida: number;
  compraIncompleta: number;
  embalagemSemVinculo: number;
  produtoSemelhante: number;
  unidadeIncompativel: Array<{ nomeItem: string; nomeProduto: string; mensagem: string }>;
  classificacaoReceita: number;
  detalhesErros: Array<{ nome: string; mensagem: string }>;
};

function textoContagem(n: number, singular: string, plural: string): string {
  return n === 1 ? singular : plural.replace('{n}', String(n));
}

/**
 * Agrega pendências e recomendações de todas as fichas do lote.
 * Deduplica por `id` de categoria — um tipo aparece no máximo uma vez no resumo,
 * exceto divergências por produto (detalhesErros / unidade-incompativel nomeadas).
 */
export function montarResumoAssistentePosImportacao(input: {
  cards: FichaLoteCard[];
  mapeamento: MapeamentoColunas;
  /** Erros do resumo do lote — entram como pendências (não ficam isolados no fim da tela). */
  detalhesErros?: Array<{ nome: string; mensagem: string }>;
}): ResumoAssistentePosImportacao {
  const c: Contadores = {
    rendimentoAusente: 0,
    rendimentoAmbiguo: 0,
    insumoInexistente: 0,
    campoObrigatorio: 0,
    valorInvalido: 0,
    unidadeNaoDefinida: 0,
    quantidadeInvalida: 0,
    compraIncompleta: 0,
    embalagemSemVinculo: 0,
    produtoSemelhante: 0,
    unidadeIncompativel: [],
    classificacaoReceita: 0,
    detalhesErros: input.detalhesErros ?? [],
  };

  for (const card of input.cards) {
    if (card.status === 'ignorada') continue;

    for (const p of card.pendencias) {
      switch (p.tipo) {
        case 'rendimento-ausente':
          c.rendimentoAusente += 1;
          break;
        case 'rendimento-ambiguo':
          c.rendimentoAmbiguo += 1;
          break;
        case 'insumo-inexistente':
          c.insumoInexistente += 1;
          break;
        case 'campo-obrigatorio':
          c.campoObrigatorio += 1;
          break;
        case 'valor-invalido':
          c.valorInvalido += 1;
          break;
        case 'unidade-incompativel':
          c.unidadeIncompativel.push({
            nomeItem: p.nomeItem,
            nomeProduto: card.nomeProduto,
            mensagem: p.mensagem,
          });
          break;
        case 'produto-semelhante':
          c.produtoSemelhante += 1;
          break;
        case 'classificacao-receita':
          c.classificacaoReceita += 1;
          break;
        default:
          break;
      }
    }

    const ap = montarApresentacaoCard(card, input.mapeamento);
    c.unidadeNaoDefinida += ap.cartoesPendencia.filter((x) => x.tipo === 'unidade').length;
    c.quantidadeInvalida += ap.cartoesPendencia.filter((x) => x.tipo === 'quantidade').length;
    c.compraIncompleta += ap.qtdIdentificadosIncompletos;
    if (
      ap.resumoPendencias.some(
        (item) => item.texto.includes('embalagem') && item.texto.includes('sem vínculo'),
      )
    ) {
      c.embalagemSemVinculo += 1;
    }
  }

  const pendencias: ItemResumoPosImportacao[] = [];
  const recomendacoes: ItemResumoPosImportacao[] = [];

  const pushPend = (item: Omit<ItemResumoPosImportacao, 'natureza'>) => {
    pendencias.push({ ...item, natureza: 'pendencia' });
  };
  const pushRec = (item: Omit<ItemResumoPosImportacao, 'natureza'>) => {
    recomendacoes.push({ ...item, natureza: 'recomendacao' });
  };

  // —— PENDÊNCIAS ——
  if (c.compraIncompleta > 0) {
    pushPend({
      id: 'compra-incompleta',
      texto: textoContagem(
        c.compraIncompleta,
        '1 ingrediente precisa de dados de compra',
        '{n} ingredientes precisam de dados de compra',
      ),
      justificativa:
        'Sem essas informações o CustoCerto não consegue calcular corretamente o custo desses ingredientes.',
      ctaRotulo: 'Revisar ingredientes',
      ctaAcao: 'revisar-ingredientes',
    });
  }

  if (c.unidadeIncompativel.length > 0) {
    // Agrupa por produto+item para não duplicar
    const vistos = new Set<string>();
    for (const u of c.unidadeIncompativel) {
      const id = `unidade-incompativel:${u.nomeProduto}:${u.nomeItem}`;
      if (vistos.has(id)) continue;
      vistos.add(id);
      pushPend({
        id,
        texto: `Encontramos uma inconsistência de unidade em ${u.nomeItem}`,
        justificativa:
          `A embalagem/ingrediente ${u.nomeItem} (ficha ${u.nomeProduto}) está com unidade incompatível entre o cadastro e a ficha. ` +
          'Não conseguimos calcular automaticamente o custo. O custo ficará pendente até que essa informação seja revisada.',
        ctaRotulo: 'Revisar agora',
        ctaAcao: 'abrir-ficha',
        nomeProduto: u.nomeProduto,
      });
    }
  }

  // Detalhes de erro do lote → pendências nomeadas (não isoladas no fim da tela)
  const errosVistos = new Set<string>();
  for (const e of c.detalhesErros) {
    const id = `erro-lote:${e.nome}:${e.mensagem}`;
    if (errosVistos.has(id)) continue;
    errosVistos.add(id);
    // Evita duplicar o mesmo fato já coberto por unidade-incompativel
    const jaCoberto = pendencias.some(
      (p) =>
        p.nomeProduto === e.nome &&
        (p.id.startsWith('unidade-incompativel:') ||
          e.mensagem.toLowerCase().includes('unidade')),
    );
    if (jaCoberto && /unidade|embalagem|diverg/i.test(e.mensagem)) continue;
    pushPend({
      id,
      texto: `${e.nome} precisa de atenção`,
      justificativa: e.mensagem,
      ctaRotulo: 'Abrir ficha',
      ctaAcao: 'abrir-ficha',
      nomeProduto: e.nome,
    });
  }

  if (c.rendimentoAusente > 0) {
    pushPend({
      id: 'rendimento-ausente',
      texto: textoContagem(
        c.rendimentoAusente,
        'Receita sem rendimento',
        '{n} fichas sem rendimento',
      ),
      justificativa:
        'Sem rendimento o CustoCerto não calcula o custo unitário da base ou do lote.',
      ctaRotulo: 'Revisar fichas',
      ctaAcao: 'revisar-fichas',
    });
  }

  if (c.insumoInexistente > 0) {
    pushPend({
      id: 'insumo-inexistente',
      texto: textoContagem(
        c.insumoInexistente,
        '1 ingrediente não encontrado',
        '{n} ingredientes não encontrados',
      ),
      justificativa:
        'Vincule ou cadastre o ingrediente com dados de compra para liberar o custo da ficha.',
      ctaRotulo: 'Revisar ingredientes',
      ctaAcao: 'revisar-ingredientes',
    });
  }

  if (c.unidadeNaoDefinida > 0) {
    pushPend({
      id: 'unidade-nao-definida',
      texto: textoContagem(
        c.unidadeNaoDefinida,
        'Unidade ainda não definida',
        '{n} unidades ainda não definidas',
      ),
      justificativa:
        'Sem unidade válida não é possível converter quantidades nem calcular o custo.',
      ctaRotulo: 'Revisar fichas',
      ctaAcao: 'revisar-fichas',
    });
  }

  if (c.quantidadeInvalida > 0) {
    pushPend({
      id: 'quantidade-invalida',
      texto: textoContagem(
        c.quantidadeInvalida,
        '1 quantidade inválida',
        '{n} quantidades inválidas',
      ),
      justificativa: 'Quantidades inválidas impedem o cálculo do custo da linha.',
      ctaRotulo: 'Revisar fichas',
      ctaAcao: 'revisar-fichas',
    });
  }

  if (c.embalagemSemVinculo > 0) {
    pushPend({
      id: 'embalagem-sem-vinculo',
      texto: textoContagem(
        c.embalagemSemVinculo,
        '1 embalagem ainda sem vínculo',
        '{n} embalagens ainda sem vínculo',
      ),
      justificativa:
        'Embalagens sem vínculo no catálogo não entram no custo da ficha.',
      ctaRotulo: 'Revisar fichas',
      ctaAcao: 'revisar-fichas',
    });
  }

  if (c.campoObrigatorio > 0) {
    pushPend({
      id: 'campo-obrigatorio',
      texto: textoContagem(
        c.campoObrigatorio,
        'Campo obrigatório não preenchido',
        '{n} campos obrigatórios não preenchidos',
      ),
      justificativa: 'Complete os campos obrigatórios para concluir a importação da ficha.',
      ctaRotulo: 'Revisar fichas',
      ctaAcao: 'revisar-fichas',
    });
  }

  if (c.valorInvalido > 0) {
    pushPend({
      id: 'valor-invalido',
      texto: textoContagem(
        c.valorInvalido,
        '1 valor inválido',
        '{n} valores inválidos',
      ),
      justificativa: 'Valores inválidos precisam ser corrigidos antes de precificar.',
      ctaRotulo: 'Revisar fichas',
      ctaAcao: 'revisar-fichas',
    });
  }

  if (c.produtoSemelhante > 0) {
    pushPend({
      id: 'produto-semelhante',
      texto: textoContagem(
        c.produtoSemelhante,
        'Produto semelhante aguardando confirmação',
        '{n} produtos semelhantes aguardando confirmação',
      ),
      justificativa:
        'Confirme se é o mesmo produto ou se deve ser criado um novo cadastro.',
      ctaRotulo: 'Revisar fichas',
      ctaAcao: 'revisar-fichas',
    });
  }

  if (c.rendimentoAmbiguo > 0) {
    pushPend({
      id: 'rendimento-ambiguo',
      texto: textoContagem(
        c.rendimentoAmbiguo,
        'Rendimento ambíguo — confirme o valor',
        '{n} rendimentos ambíguos — confirme os valores',
      ),
      justificativa: 'Confirme o rendimento para calcular o custo unitário corretamente.',
      ctaRotulo: 'Revisar fichas',
      ctaAcao: 'revisar-fichas',
    });
  }

  // —— RECOMENDAÇÕES (qualidade, módulo importação) ——
  if (c.classificacaoReceita > 0) {
    pushRec({
      id: 'classificacao-receita',
      texto: textoContagem(
        c.classificacaoReceita,
        'Categoria da receita pode ser revista',
        '{n} fichas: categoria da receita pode ser revista',
      ),
      justificativa: 'Confirmar se é produto final ou base melhora a organização do catálogo.',
      ctaRotulo: 'Revisar fichas',
      ctaAcao: 'revisar-fichas',
    });
  }

  // —— CONQUISTAS (somente 100% verdadeiro) ——
  const conquistasCandidatas: ConquistaAssistenteCatalogo[] = [];
  const cardsAtivos = input.cards.filter((card) => card.status !== 'ignorada');
  if (cardsAtivos.length > 0 && c.insumoInexistente === 0 && c.compraIncompleta === 0) {
    conquistasCandidatas.push({
      id: 'ingredientes-reconhecidos',
      texto: 'Todos os ingredientes foram reconhecidos.',
      prioridade: 10,
      modulo: 'importacao',
    });
  }
  if (cardsAtivos.length > 0 && c.unidadeIncompativel.length === 0 && c.unidadeNaoDefinida === 0) {
    conquistasCandidatas.push({
      id: 'unidades-ok',
      texto: 'Nenhuma inconsistência de unidade encontrada.',
      prioridade: 20,
      modulo: 'importacao',
    });
  }
  if (cardsAtivos.length > 0 && c.rendimentoAusente === 0 && c.rendimentoAmbiguo === 0) {
    conquistasCandidatas.push({
      id: 'rendimento-ok',
      texto: 'Todas as fichas possuem rendimento definido ou não exigem.',
      prioridade: 30,
      modulo: 'importacao',
    });
  }
  if (c.detalhesErros.length === 0 && cardsAtivos.length > 0) {
    conquistasCandidatas.push({
      id: 'sem-erros-lote',
      texto: 'Nenhuma ficha com erro de importação.',
      prioridade: 40,
      modulo: 'importacao',
    });
  }

  return {
    pendencias,
    recomendacoes,
    conquistas: priorizarConquistasAssistente(conquistasCandidatas),
  };
}
