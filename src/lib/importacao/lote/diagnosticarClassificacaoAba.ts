/**
 * Diagnóstico da heurística de classificação de aba (somente leitura / homologação).
 * Não altera regras — apenas explica por que uma aba vira ficha, catálogo ou ambígua.
 */

import {
  abaPareceCatalogoEmbalagens,
  abaPareceCatalogoInsumos,
  abaPareceCandidatoCatalogoAmbiguo,
  abaPareceQualquerCatalogo,
  abaPareceTabelaFicha,
} from '@/lib/importacao/lote/lerFontesImportacao';
import { normalizarCabecalho } from '@/lib/importacao/texto';
import {
  SINONIMOS_COLUNA_INGREDIENTE,
  SINONIMOS_COLUNA_PRODUTO,
  SINONIMOS_COLUNA_QUANTIDADE,
  SINONIMOS_COLUNA_UNIDADE,
} from '@/lib/importacao/sinonimosColunasImportacao';

function cabecalhoCombinaLocal(cabecalho: string, sinonimos: readonly string[]): boolean {
  const norm = normalizarCabecalho(cabecalho);
  if (!norm) return false;
  const tokens = new Set(norm.split(' ').filter(Boolean));
  return sinonimos.some((s) => {
    const sn = normalizarCabecalho(s);
    if (!sn) return false;
    if (norm === sn) return true;
    if (norm.startsWith(`${sn} `)) return true;
    if (sn.includes(' ') && norm.includes(sn)) return true;
    const snTokens = sn.split(' ').filter(Boolean);
    if (snTokens.length === 1 && snTokens[0]!.length >= 3 && tokens.has(snTokens[0]!)) {
      return true;
    }
    return false;
  });
}

export type CriterioDiagnostico = {
  id: string;
  titulo: string;
  passou: boolean;
  detalhe: string;
};

export type DiagnosticoClassificacaoAba = {
  cabecalhos: string[];
  criterios: CriterioDiagnostico[];
  flags: {
    catalogoInsumos: boolean;
    catalogoEmbalagens: boolean;
    qualquerCatalogo: boolean;
    tabelaFicha: boolean;
    candidatoAmbiguo: boolean;
  };
  resultado:
    | 'ficha'
    | 'catalogo'
    | 'candidato-ambiguo'
    | 'descartada';
  motivoExato: string;
  /** Condição booleana que fechou o destino em workbookParaItens (multi-aba). */
  condicaoQueDescartouComoFicha: string | null;
};

/**
 * Relatório critério a critério — espelha a lógica real de lerFontesImportacao.ts.
 */
export function diagnosticarClassificacaoAba(cabecalhos: string[]): DiagnosticoClassificacaoAba {
  const norms = cabecalhos.map((c) => normalizarCabecalho(c));

  const temIngrediente = cabecalhos.some((c) =>
    cabecalhoCombinaLocal(c, SINONIMOS_COLUNA_INGREDIENTE),
  );
  const temQuantidade = cabecalhos.some((c) =>
    cabecalhoCombinaLocal(c, SINONIMOS_COLUNA_QUANTIDADE),
  );
  const temUnidade = cabecalhos.some((c) => cabecalhoCombinaLocal(c, SINONIMOS_COLUNA_UNIDADE));
  const temProduto = cabecalhos.some((c) => cabecalhoCombinaLocal(c, SINONIMOS_COLUNA_PRODUTO));

  const catalogoInsumos = abaPareceCatalogoInsumos(cabecalhos);
  const catalogoEmbalagens = abaPareceCatalogoEmbalagens(cabecalhos);
  const qualquerCatalogo = abaPareceQualquerCatalogo(cabecalhos);
  const tabelaFicha = abaPareceTabelaFicha(cabecalhos);

  // Espelha abaPareceCandidatoCatalogoAmbiguo campo a campo
  const temNomeAmbiguo = norms.some(
    (n) =>
      n === 'nome' ||
      n.startsWith('nome ') ||
      n.includes('ingred') ||
      n.includes('insumo') ||
      n.includes('item'),
  );
  const temPrecoAmbiguo = norms.some((n) => {
    if (n.includes('unitario') || n.includes('total') || n.includes('utilizado')) return false;
    return n.includes('preco') || n.includes('preço') || n.includes('valor pago') || n === 'valor';
  });
  const colunasPrecoAmbiguo = cabecalhos.filter((c) => {
    const n = normalizarCabecalho(c);
    if (n.includes('unitario') || n.includes('total') || n.includes('utilizado')) return false;
    return n.includes('preco') || n.includes('preço') || n.includes('valor pago') || n === 'valor';
  });
  const temQtdAmbiguo = temQuantidade;
  const temUndAmbiguo = temUnidade;
  const formulaAmbiguo =
    temNomeAmbiguo && temPrecoAmbiguo && !(temQtdAmbiguo && temUndAmbiguo);
  const candidatoAmbiguo = abaPareceCandidatoCatalogoAmbiguo(cabecalhos);

  const criterios: CriterioDiagnostico[] = [
    {
      id: 'nao-vazio',
      titulo: 'Cabeçalhos presentes',
      passou: cabecalhos.length > 0,
      detalhe: cabecalhos.length
        ? `Cabeçalhos detectados: [${cabecalhos.join(' | ')}]`
        : 'Nenhum cabeçalho',
    },
    {
      id: 'nao-catalogo-insumos',
      titulo: 'Não é catálogo completo de insumos (abaPareceCatalogoInsumos)',
      passou: !catalogoInsumos,
      detalhe: catalogoInsumos
        ? 'Falhou: classificada como catálogo de insumos → abaPareceTabelaFicha=false'
        : 'Não é catálogo completo de insumos',
    },
    {
      id: 'nao-catalogo-embalagens',
      titulo: 'Não é catálogo de embalagens (abaPareceCatalogoEmbalagens)',
      passou: !catalogoEmbalagens,
      detalhe: catalogoEmbalagens
        ? 'Falhou: classificada como catálogo de embalagens → abaPareceTabelaFicha=false'
        : 'Não é catálogo de embalagens',
    },
    {
      id: 'sinal-ingrediente-ou-produto',
      titulo: 'Coluna de ingrediente OU produto (obrigatório para ficha)',
      passou: temIngrediente || temProduto,
      detalhe: `temIngrediente=${temIngrediente} (sinônimos: ${SINONIMOS_COLUNA_INGREDIENTE.join(', ')}); temProduto=${temProduto} (sinônimos: ${SINONIMOS_COLUNA_PRODUTO.join(', ')}). Nota: "Item"/"Nome" sozinhos NÃO contam como ingrediente para ficha.`,
    },
    {
      id: 'sinal-quantidade-ou-unidade',
      titulo: 'Coluna de quantidade OU unidade (obrigatório para ficha)',
      passou: temQuantidade || temUnidade,
      detalhe: `temQuantidade=${temQuantidade}; temUnidade=${temUnidade}. Fórmula ficha: (ingrediente|produto) && (quantidade|unidade) = ${tabelaFicha}`,
    },
    {
      id: 'abaPareceTabelaFicha',
      titulo: 'Resultado abaPareceTabelaFicha()',
      passou: tabelaFicha,
      detalhe: tabelaFicha
        ? 'Passou — seria aceita como ficha'
        : 'FALHOU — esta é a condição que impede a aba de ser ficha. Só depois disso o candidato ambíguo pode ser avaliado.',
    },
    {
      id: 'nome-ambiguo',
      titulo: 'Sinal de nome para candidato ambíguo (nome|ingred|insumo|item)',
      passou: temNomeAmbiguo,
      detalhe: `temNomeAmbiguo=${temNomeAmbiguo} — mais amplo que ficha (aceita "Item" e "Nome")`,
    },
    {
      id: 'preco-ambiguo',
      titulo: 'Sinal de preço para candidato ambíguo (exclui unitário/total/utilizado)',
      passou: temPrecoAmbiguo,
      detalhe: temPrecoAmbiguo
        ? `Colunas que ativaram preço ambíguo: [${colunasPrecoAmbiguo.join(' | ')}]`
        : 'Nenhuma coluna de preço “solto” (preço/valor). Custo Unitário/Total NÃO contam aqui.',
    },
    {
      id: 'qtd-e-und-incompletos',
      titulo: 'Par quantidade+unidade incompleto (exigido pelo ambíguo)',
      passou: !(temQtdAmbiguo && temUndAmbiguo),
      detalhe: `!(temQtd && temUnd) = !(${temQtdAmbiguo} && ${temUndAmbiguo}) = ${!(temQtdAmbiguo && temUndAmbiguo)}. Se faltar quantidade OU unidade, a fórmula do ambíguo pode fechar.`,
    },
    {
      id: 'formula-ambiguo',
      titulo: 'Fórmula candidatoAmbiguo = temNome && temPreco && !(temQtd && temUnd)',
      passou: formulaAmbiguo && !qualquerCatalogo && !tabelaFicha,
      detalhe: `${temNomeAmbiguo} && ${temPrecoAmbiguo} && !(${temQtdAmbiguo} && ${temUndAmbiguo}) = ${formulaAmbiguo}; early-exit se catálogo ou ficha`,
    },
  ];

  let resultado: DiagnosticoClassificacaoAba['resultado'];
  let motivoExato: string;
  let condicaoQueDescartouComoFicha: string | null = null;

  if (qualquerCatalogo) {
    resultado = 'catalogo';
    motivoExato = catalogoInsumos
      ? 'abaPareceCatalogoInsumos=true'
      : 'abaPareceCatalogoEmbalagens=true';
  } else if (tabelaFicha) {
    resultado = 'ficha';
    motivoExato =
      'abaPareceTabelaFicha=true → (ingrediente|produto) && (quantidade|unidade)';
  } else if (candidatoAmbiguo) {
    resultado = 'candidato-ambiguo';
    motivoExato =
      'abaPareceTabelaFicha=false E abaPareceCandidatoCatalogoAmbiguo=true ' +
      `(temNome=${temNomeAmbiguo}, temPreco=${temPrecoAmbiguo}, ` +
      `temQtd=${temQtdAmbiguo}, temUnd=${temUndAmbiguo}, ` +
      `colunasPreco=[${colunasPrecoAmbiguo.join(', ')}])`;
    condicaoQueDescartouComoFicha =
      'workbookParaItens: if (multiAba && abaPareceCandidatoCatalogoAmbiguo(cabecalhos)) { catalogosDetectados.push; return; } — NÃO chama pushItemFicha';
  } else {
    resultado = 'descartada';
    motivoExato =
      'Nem catálogo, nem ficha, nem candidato ambíguo — aba ignorada no multi-aba';
    condicaoQueDescartouComoFicha =
      'workbookParaItens: if (multiAba && !abaPareceTabelaFicha) return';
  }

  return {
    cabecalhos,
    criterios,
    flags: {
      catalogoInsumos,
      catalogoEmbalagens,
      qualquerCatalogo,
      tabelaFicha,
      candidatoAmbiguo,
    },
    resultado,
    motivoExato,
    condicaoQueDescartouComoFicha,
  };
}

export function formatarDiagnosticoClassificacaoAba(
  nomeAba: string,
  diag: DiagnosticoClassificacaoAba,
): string {
  const linhas = [
    `Analisando aba: ${nomeAba}`,
    `Cabeçalhos: [${diag.cabecalhos.join(' | ')}]`,
    '',
  ];
  diag.criterios.forEach((c, i) => {
    linhas.push(`Critério ${i + 1}: ${c.titulo}`);
    linhas.push(`${c.passou ? '✓ passou' : '✗ falhou'}`);
    linhas.push(`Motivo: ${c.detalhe}`);
    linhas.push('');
  });
  linhas.push(`Resultado: ${diag.resultado}`);
  linhas.push(`Motivo exato: ${diag.motivoExato}`);
  if (diag.condicaoQueDescartouComoFicha) {
    linhas.push(`Descarte em: ${diag.condicaoQueDescartouComoFicha}`);
  }
  return linhas.join('\n');
}
