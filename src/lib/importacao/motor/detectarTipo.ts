import { sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import { normalizarCabecalho } from '@/lib/importacao/texto';
import type { PlanilhaLida } from '@/lib/importacao/tiposImportacao';
import type {
  AnalisePlanilha,
  CandidatoTipoImportacao,
  ContagemAnalisePlanilha,
  TipoImportacaoId,
} from '@/lib/importacao/motor/tiposMotor';
import { listarAdaptersImportacao } from '@/lib/importacao/motor/registry';

const LIMIAR_CONFIANCA = 55;
const LIMIAR_EMPATE = 12;

function cabecalhosNorm(planilha: PlanilhaLida): string[] {
  return planilha.cabecalhos.map(normalizarCabecalho).filter(Boolean);
}

function scorePorDefinicao(planilha: PlanilhaLida, tipoId: TipoImportacaoId): {
  score: number;
  motivos: string[];
} {
  const adapter = listarAdaptersImportacao().find((a) => a.id === tipoId);
  if (!adapter) return { score: 0, motivos: [] };

  const sugestao = sugerirMapeamentoColunas(planilha.cabecalhos, adapter.definicao);
  const camposObrigatorios = adapter.definicao.campos.filter((c) => c.obrigatorio);
  const mapeados = Object.values(sugestao.mapeamento).filter(Boolean) as string[];
  const obrigatoriosMapeados = camposObrigatorios.filter((c) => mapeados.includes(c.id));

  let score =
    camposObrigatorios.length === 0
      ? 0
      : Math.round((obrigatoriosMapeados.length / camposObrigatorios.length) * 70);

  score += Math.min(mapeados.length * 5, 20);

  const cabNorm = cabecalhosNorm(planilha);
  const palavras = adapter.palavrasChaveCabecalho ?? [];
  const hitsExtra = palavras.filter((p) => cabNorm.some((c) => c.includes(normalizarCabecalho(p))));
  score += hitsExtra.length * 8;

  const temQuantidade = cabNorm.some(
    (c) => c.includes('quantidade') || c === 'qtd' || c.includes('peso'),
  );
  const temUnidade = cabNorm.some(
    (c) =>
      c.includes('unidade') ||
      c === 'un' ||
      c === 'und' ||
      c === 'kg' ||
      c === 'g' ||
      c === 'ml',
  );
  const temIngrediente = cabNorm.some(
    (c) => c.includes('ingrediente') || c.includes('insumo') || c.includes('materia prima'),
  );
  const temProduto = cabNorm.some(
    (c) => c.includes('produto') || c.includes('receita') || c.includes('prato'),
  );
  const temPrecoVenda = cabNorm.some(
    (c) => c.includes('preco de venda') || c.includes('preco venda') || c.includes('valor de venda'),
  );
  const temPrecoCatalogo = cabNorm.some((c) => {
    if (c.includes('unitario') || c.includes('utilizado') || c.includes('venda')) return false;
    return (
      c === 'preco' ||
      c === 'preco pago' ||
      c === 'valor' ||
      c === 'custo' ||
      c.startsWith('preco ') ||
      c.startsWith('custo ')
    );
  });

  // Heurísticas distintivas — evitam empate entre adapters.
  if (tipoId === 'insumos') {
    if (temQuantidade && temUnidade && !temIngrediente) score += 25;
    if (temProduto && temIngrediente) score -= 45;
    // Catálogo com preço/custo e sem produto → ingredientes, nunca ficha
    if (temPrecoCatalogo && !temProduto) score += 35;
    if (temIngrediente && temPrecoCatalogo && !temProduto) score += 20;
  }
  if (tipoId === 'produtos') {
    if (temQuantidade && temUnidade) score -= 35;
    if (temIngrediente) score -= 45;
    if (temPrecoVenda) score += 18;
  }
  if (tipoId === 'fichas') {
    if (temProduto && temIngrediente) score += 30;
    if (!temIngrediente) score -= 25;
    // Preço de catálogo sem coluna produto → não é ficha técnica
    if (temPrecoCatalogo && !temProduto) score -= 50;
    if (!temProduto && temIngrediente && temPrecoCatalogo) score -= 40;
  }

  score = Math.round(Math.max(0, score) * (adapter.pesoDeteccao ?? 1));

  const motivos: string[] = [];
  if (obrigatoriosMapeados.length > 0) {
    motivos.push(
      `${obrigatoriosMapeados.length} de ${camposObrigatorios.length} campos obrigatórios reconhecidos`,
    );
  }
  for (const hit of hitsExtra.slice(0, 3)) {
    motivos.push(`Coluna relacionada a “${hit}”`);
  }

  return { score: Math.min(score, 100), motivos };
}

/**
 * Analisa a planilha e sugere o tipo de importação.
 * Em caso de dúvida (score baixo ou empate), pede confirmação — nunca assume.
 */
export function analisarPlanilha(planilha: PlanilhaLida): AnalisePlanilha {
  const adapters = listarAdaptersImportacao();
  const candidatos: CandidatoTipoImportacao[] = adapters
    .map((adapter) => {
      const { score, motivos } = scorePorDefinicao(planilha, adapter.id);
      return {
        tipoId: adapter.id,
        titulo: adapter.definicao.titulo,
        score,
        motivos,
      };
    })
    .sort((a, b) => b.score - a.score);

  const top = candidatos[0];
  const segundo = candidatos[1];
  const empate =
    !!top &&
    !!segundo &&
    top.score - segundo.score < LIMIAR_EMPATE &&
    segundo.score >= LIMIAR_CONFIANCA - 10;
  const confiancaAlta = !!top && top.score >= LIMIAR_CONFIANCA && !empate;

  const sugestaoAutomatica = confiancaAlta ? top.tipoId : null;
  const precisaConfirmacao = !sugestaoAutomatica;

  const contagens: ContagemAnalisePlanilha = {
    ingredientes: 0,
    embalagens: 0,
    produtos: 0,
    fichas: 0,
  };

  // Contagens só dos candidatos com score relevante — evita misturar tipos.
  const idsRelevantes = new Set(
    candidatos.filter((c) => c.score >= LIMIAR_CONFIANCA - 15).map((c) => c.tipoId),
  );
  if (idsRelevantes.size === 0 && top) idsRelevantes.add(top.tipoId);

  for (const adapter of adapters) {
    if (!idsRelevantes.has(adapter.id)) continue;
    const parcial = adapter.estimarContagens?.(planilha);
    if (!parcial) continue;
    contagens.ingredientes += parcial.ingredientes ?? 0;
    contagens.embalagens += parcial.embalagens ?? 0;
    contagens.produtos += parcial.produtos ?? 0;
    contagens.fichas += parcial.fichas ?? 0;
  }

  const detalhes: string[] = [];
  if (contagens.ingredientes > 0) {
    detalhes.push(
      `${contagens.ingredientes} ${contagens.ingredientes === 1 ? 'ingrediente' : 'ingredientes'}`,
    );
  }
  if (contagens.embalagens > 0) {
    detalhes.push(
      `${contagens.embalagens} ${contagens.embalagens === 1 ? 'embalagem' : 'embalagens'}`,
    );
  }
  if (contagens.produtos > 0) {
    detalhes.push(
      `${contagens.produtos} ${contagens.produtos === 1 ? 'produto' : 'produtos'}`,
    );
  }
  if (contagens.fichas > 0) {
    detalhes.push(
      `${contagens.fichas} ${contagens.fichas === 1 ? 'ficha técnica' : 'fichas técnicas'}`,
    );
  }

  let mensagemAssistente = 'Analisamos sua planilha.';
  if (sugestaoAutomatica && top) {
    mensagemAssistente = `Analisamos sua planilha. Identificamos: ${top.titulo}.`;
  } else if (precisaConfirmacao) {
    mensagemAssistente =
      'Analisamos sua planilha, mas precisamos da sua confirmação sobre o que deseja importar.';
  }

  return {
    planilha,
    candidatos,
    sugestaoAutomatica,
    precisaConfirmacao,
    contagens,
    mensagemAssistente,
    detalhes,
  };
}
