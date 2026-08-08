/**
 * Revalida pendências da sessão consultando os módulos.
 * Não inventa regras — reutiliza predicados/contagens existentes.
 */

import { calcularContagensAssistenteFicha } from '@/lib/fichas/assistenteFichaTecnica';
import type { ProdutoAssistenteFicha } from '@/lib/fichas/assistenteFichaTecnica';
import { compraInsumoEstaCompleta } from '@/lib/importacao/insumos/regraQuantidadeFichaVsCompra';
import type {
  PendenciaSessaoImportacao,
  SessaoImportacao,
} from '@/lib/importacao/sessao/tiposSessaoImportacao';

export type ContextoRevalidacaoSessao = {
  produtos: ProdutoAssistenteFicha[];
  insumos: Array<{
    id: string;
    custo_embalagem: number;
    quantidade_embalagem: number;
  }>;
  classificacaoConfirmada: boolean;
  /** IDs ainda sinalizados pela ponte de custo pendente (módulo Precificação). */
  idsCustoNaoDeterminado?: string[];
};

function entidadesAindaPendentes(
  pendencia: PendenciaSessaoImportacao,
  ctx: ContextoRevalidacaoSessao,
): string[] {
  const ids = pendencia.entidadeIds;
  const produtosById = new Map(ctx.produtos.map((p) => [p.id, p]));
  const insumosById = new Map(ctx.insumos.map((i) => [i.id, i]));

  switch (pendencia.consulta) {
    case 'insumo-compra-incompleta':
      return ids.filter((id) => {
        const i = insumosById.get(id);
        return i ? !compraInsumoEstaCompleta(i) : false;
      });

    case 'produto-sem-categoria':
      return ids.filter((id) => {
        const p = produtosById.get(id);
        if (!p) return false;
        return (
          (p.tipo === 'unitario' || p.tipo === 'receita') &&
          (p.categoria == null || p.categoria === undefined || p.categoria === '')
        );
      });

    case 'ficha-sem-rendimento': {
      const contagens = calcularContagensAssistenteFicha({ produtos: ctx.produtos });
      const set = new Set(contagens.idsSemRendimento);
      return ids.filter((id) => set.has(id));
    }

    case 'ficha-revisar-unidade': {
      const contagens = calcularContagensAssistenteFicha({ produtos: ctx.produtos });
      const set = new Set([
        ...contagens.idsRevisarUnidade,
        ...(ctx.idsCustoNaoDeterminado ?? []),
      ]);
      return ids.filter((id) => {
        if (set.has(id)) return true;
        const p = produtosById.get(id);
        if (!p) return false;
        if (p.temUnidadeIncompativel === true) return true;
        if (p.temUnidadeIncompativel === false) return false;
        // Sem sinal claro — mantém (não some só por navegar)
        return true;
      });
    }

    case 'ficha-sem-embalagem': {
      // Só resolve com sinal positivo de embalagem
      return ids.filter((id) => {
        const p = produtosById.get(id);
        if (!p) return false;
        return p.possuiEmbalagem !== true;
      });
    }

    case 'classificacao-inteligente':
      return ctx.classificacaoConfirmada ? [] : ['_'];

    case 'snapshot-entidades':
      // Sem consulta de módulo disponível — não mantém fantasma na Central.
      return [];
  }
}

/**
 * Remove pendências resolvidas e atualiza marcos.
 * Retorna nova sessão (imutável) — o caller persiste.
 */
export function revalidarSessaoImportacao(
  sessao: SessaoImportacao,
  ctx: ContextoRevalidacaoSessao,
): SessaoImportacao {
  if (sessao.status !== 'ativa') return sessao;

  const classificacaoConfirmada =
    sessao.classificacaoConfirmada || ctx.classificacaoConfirmada;

  const pendenciasRestantes: PendenciaSessaoImportacao[] = [];
  for (const p of sessao.pendencias) {
    const ainda = entidadesAindaPendentes(p, {
      ...ctx,
      classificacaoConfirmada,
    });
    if (ainda.length === 0) continue;
    pendenciasRestantes.push({
      ...p,
      entidadeIds: p.consulta === 'classificacao-inteligente' ? [] : ainda.filter((x) => x !== '_'),
    });
  }

  const marcos = sessao.marcos.map((m) => {
    if (m.id === 'classificacao-inteligente') {
      return { ...m, concluido: classificacaoConfirmada };
    }
    return m;
  });

  return {
    ...sessao,
    classificacaoConfirmada,
    pendencias: pendenciasRestantes,
    marcos,
  };
}

export function sessaoTotalmenteResolvida(sessao: SessaoImportacao): boolean {
  return (
    sessao.pendencias.length === 0 &&
    sessao.marcos.every((m) => m.concluido)
  );
}
