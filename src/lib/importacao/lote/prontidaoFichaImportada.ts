import type { FichaLoteCard } from '@/lib/importacao/lote/tiposLote';
import { rendimentoEfetivoParaCard } from '@/lib/importacao/lote/interpretarEstruturaReceita';

/**
 * Contrato de segurança pós-importação.
 *
 * IMPORTADA = ficha gravada no CustoCerto (status importada / criada).
 * PRONTA PARA PRECIFICAR = dados estruturais críticos validados.
 *
 * Não inventa dados para transformar pendente em pronta.
 */
export function fichaProntaParaPrecificar(card: FichaLoteCard): boolean {
  if (card.status === 'ignorada' || card.decisaoProdutoAusente === 'ignorar') {
    return false;
  }
  if (card.status === 'erro' || card.status === 'pendente') return false;

  // Precisa ter sido gravada ou estar estruturalmente completa para gravação
  if (card.status !== 'importada' && card.status !== 'pronta') return false;

  // unidade-incompativel = atenção/recomendação (não bloqueia precificação)
  if (card.pendencias.some((p) => p.tipo === 'unidade-desconhecida')) {
    return false;
  }

  if (!card.classificacaoReceita || card.classificacaoReceita.precisaConfirmar) {
    return false;
  }

  const rend = rendimentoEfetivoParaCard(
    card.interpretacao ?? {
      rendimento: null,
      tempoPreparoMinutos: null,
      modoProducao: 'indefinido',
      custosIndiretosDetectados: [],
      maoDeObraDetectada: false,
      valoresReferencia: [],
      embalagensExtras: [],
    },
    card.rendimentoConfirmado,
  );
  if (rend.precisaConfirmar || rend.valor == null || rend.valor <= 0) return false;

  const linhasValidas = card.linhas.filter((l) => {
    if (!l.registro) return false;
    if (l.decisaoInsumoAusente === 'ignorar') return false;
    return l.registro.quantidade > 0 && !!l.registro.unidade;
  });
  if (linhasValidas.length === 0) return false;

  // Ingredientes/embalagens ainda sem vínculo
  if (
    card.linhas.some(
      (l) =>
        l.insumoAusenteNome &&
        l.decisaoInsumoAusente !== 'ignorar' &&
        l.registro?.papelItem !== 'preparo',
    )
  ) {
    return false;
  }

  // Embalagens da ficha precisam estar vinculadas (quando presentes)
  const embalagens = card.linhas.filter((l) => l.registro?.papelItem === 'embalagem');
  for (const emb of embalagens) {
    if (emb.decisaoInsumoAusente === 'ignorar') continue;
    if (emb.insumoAusenteNome && !emb.insumoSelecionadoId) return false;
    if (!emb.registro || emb.registro.quantidade <= 0 || !emb.registro.unidade) return false;
  }

  // Preparos referenciados precisam existir como ficha do lote/produto
  const preparos = card.linhas.filter((l) => l.registro?.papelItem === 'preparo');
  for (const p of preparos) {
    if (!p.registro || p.registro.quantidade <= 0) return false;
  }

  return true;
}

export function resumirProntidaoImportacao(cards: FichaLoteCard[]): {
  importadas: number;
  prontasParaPrecificar: number;
  aindaPrecisamInformacao: number;
} {
  const importadas = cards.filter(
    (c) => c.status === 'importada' || c.status === 'pronta',
  ).length;
  const prontas = cards.filter(fichaProntaParaPrecificar).length;
  return {
    importadas,
    prontasParaPrecificar: prontas,
    aindaPrecisamInformacao: Math.max(0, importadas - prontas),
  };
}
