/**
 * Classificação da estrutura completa do arquivo (catálogos + fichas).
 * Reutiliza abaPareceCatalogoInsumos / abaPareceTabelaFicha.
 * Não altera o parser de fichas homologado.
 */

import {
  abaPareceCatalogoEmbalagens,
  abaPareceCatalogoInsumos,
  abaPareceQualquerCatalogo,
  abaPareceTabelaFicha,
  type CatalogoDetectadoFonte,
} from '@/lib/importacao/lote/lerFontesImportacao';
import { homologLog, homologWarn } from '@/lib/importacao/lote/homologImportLog';
import { logPipelineEtapa } from '@/lib/importacao/lote/homologPipelineAudit';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import { CAMPOS_INSUMO, DEFINICAO_IMPORTACAO_INSUMOS } from '@/lib/importacao/tipos/insumos';
import type { PlanilhaLida } from '@/lib/importacao/tiposImportacao';
import { normalizarCabecalho } from '@/lib/importacao/texto';
import { colunaPorCampo, sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';

export type TipoCatalogoDetectado = 'ingredientes' | 'embalagens' | 'misto' | 'ambiguo';

export type CatalogoComPlanilha = CatalogoDetectadoFonte & {
  planilha: PlanilhaLida;
  tipo: TipoCatalogoDetectado;
  confianca: 'alta' | 'media' | 'baixa';
};

export type AnaliseEstruturaWorkbook = {
  /** Há base de compra + fichas com confiança suficiente para confirmar ordem. */
  mistoConfirmavel: boolean;
  /** Há candidato a base, mas confiança baixa — pedir confirmação do usuário. */
  mistoAmbiguo: boolean;
  /** Só fichas (sem base no arquivo). */
  somenteFichas: boolean;
  catalogos: CatalogoComPlanilha[];
  itensFicha: ItemImportacao[];
  contagens: {
    ingredientes: number;
    embalagens: number;
    fichas: number;
  };
};

const SINAIS_NOME_EMBALAGEM = [
  'forminha',
  'caixa',
  'saco',
  'pote',
  'tampa',
  'blister',
  'bandeja',
  'marmitex',
  'copo',
  'garrafa',
  'etiqueta',
  'adesivo',
  'canudo',
  'colher',
  'guardanapo',
  'filme',
  'aluminio',
  'alumínio',
  'fita',
  'celofane',
  'kraft',
];

/** Colunas calculadas — não usar como preço/quantidade primários. */
export function colunaPareceCalculada(cabecalho: string): boolean {
  const n = normalizarCabecalho(cabecalho);
  if (!n) return false;
  return (
    n.includes('custo por') ||
    n.includes('custo unitario') ||
    n.includes('custo total') ||
    n.includes('preco unitario') ||
    n.includes('preço unitario') ||
    (n.includes('unitario') && (n.includes('custo') || n.includes('preco')))
  );
}

function fracaoNomesParecemEmbalagem(linhas: Record<string, string>[], colNome: string): number {
  if (linhas.length === 0) return 0;
  let hits = 0;
  for (const lin of linhas) {
    const nome = normalizarCabecalho(String(lin[colNome] ?? ''));
    if (!nome) continue;
    if (SINAIS_NOME_EMBALAGEM.some((s) => nome.includes(s))) hits += 1;
  }
  return hits / linhas.length;
}

export function classificarTipoCatalogo(
  cabecalhos: string[],
  linhas: Record<string, string>[],
): { tipo: TipoCatalogoDetectado; confianca: 'alta' | 'media' | 'baixa' } {
  const pareceInsumo = abaPareceCatalogoInsumos(cabecalhos);
  const pareceEmb = abaPareceCatalogoEmbalagens(cabecalhos);

  const sugestao = sugerirMapeamentoColunas(cabecalhos, DEFINICAO_IMPORTACAO_INSUMOS);
  const porCampo = colunaPorCampo(sugestao.mapeamento);
  const colNome = porCampo[CAMPOS_INSUMO.nome];
  const fracaoEmb = colNome ? fracaoNomesParecemEmbalagem(linhas, colNome) : 0;

  if (pareceEmb && !pareceInsumo) {
    return { tipo: 'embalagens', confianca: 'alta' };
  }
  if (pareceInsumo && pareceEmb) {
    if (fracaoEmb >= 0.6) return { tipo: 'embalagens', confianca: 'alta' };
    if (fracaoEmb <= 0.2) return { tipo: 'ingredientes', confianca: 'alta' };
    return { tipo: 'misto', confianca: 'media' };
  }
  if (pareceInsumo) {
    if (fracaoEmb >= 0.7) return { tipo: 'embalagens', confianca: 'alta' };
    return { tipo: 'ingredientes', confianca: 'alta' };
  }
  if (pareceEmb) {
    return { tipo: 'embalagens', confianca: 'media' };
  }

  // Candidato parcial: tem nome+preço mas falta algo
  const temPreco = cabecalhos.some((c) => {
    const n = normalizarCabecalho(c);
    return (n.includes('preco') || n.includes('preço') || n.includes('valor')) && !colunaPareceCalculada(c);
  });
  const temNome = cabecalhos.some((c) => {
    const n = normalizarCabecalho(c);
    return (
      n === 'nome' ||
      n.includes('ingred') ||
      n.includes('insumo') ||
      n.includes('item')
    );
  });
  if (temNome && temPreco) {
    return { tipo: 'ambiguo', confianca: 'baixa' };
  }

  return { tipo: 'ambiguo', confianca: 'baixa' };
}

export function enriquecerCatalogosDetectados(
  catalogos: CatalogoDetectadoFonte[],
): CatalogoComPlanilha[] {
  const out: CatalogoComPlanilha[] = [];
  for (const c of catalogos) {
    if (!c.planilha) continue;
    const { tipo, confianca } = classificarTipoCatalogo(c.cabecalhos, c.planilha.linhas);
    out.push({
      ...c,
      planilha: c.planilha,
      tipo,
      confianca,
      qtdLinhas: c.planilha.linhas.length,
    });
  }
  return out;
}

export function analisarEstruturaWorkbook(input: {
  itensFicha: ItemImportacao[];
  catalogos: CatalogoDetectadoFonte[];
}): AnaliseEstruturaWorkbook {
  const catalogos = enriquecerCatalogosDetectados(input.catalogos);
  const alta = catalogos.filter((c) => c.confianca === 'alta' || c.confianca === 'media');
  const ambiguos = catalogos.filter((c) => c.confianca === 'baixa' || c.tipo === 'ambiguo');
  const temBaseAlta = alta.some(
    (c) => c.tipo === 'ingredientes' || c.tipo === 'embalagens' || c.tipo === 'misto',
  );
  // Itens promovidos de catálogo (só-ingredientes) não contam como ficha técnica
  const filtroDetalhe = input.itensFicha.map((i) => {
    const pareceFicha = abaPareceTabelaFicha(i.planilha.cabecalhos);
    const pareceCatalogo = abaPareceQualquerCatalogo(i.planilha.cabecalhos);
    const passa = pareceFicha && !pareceCatalogo;
    return {
      nome: i.nomeAba ?? i.nomeArquivo,
      nomeProdutoSugerido: i.nomeProdutoSugerido,
      cabecalhos: i.planilha.cabecalhos,
      qtdLinhas: i.planilha.linhas.length,
      pareceFicha,
      pareceCatalogo,
      passaFiltroItensFicha: passa,
      motivoRemocao: passa
        ? null
        : !pareceFicha
          ? 'abaPareceTabelaFicha=false'
          : 'abaPareceQualquerCatalogo=true',
    };
  });
  const itensFicha = input.itensFicha.filter(
    (i) =>
      abaPareceTabelaFicha(i.planilha.cabecalhos) &&
      !abaPareceQualquerCatalogo(i.planilha.cabecalhos),
  );
  homologLog('2a. analisarEstruturaWorkbook (filtro itensFicha)', {
    qtdEntrada: input.itensFicha.length,
    qtdSaida: itensFicha.length,
    qtdRemovidos: input.itensFicha.length - itensFicha.length,
    nomesEntrada: input.itensFicha.map((i) => i.nomeAba ?? i.nomeArquivo),
    nomesSaida: itensFicha.map((i) => i.nomeAba ?? i.nomeArquivo),
    filtroDetalhe,
    qtdCatalogos: catalogos.length,
    catalogos: catalogos.map((c) => ({
      aba: c.nomeAba,
      tipo: c.tipo,
      confianca: c.confianca,
      linhas: c.qtdLinhas,
    })),
  });
  if (input.itensFicha.length > 0 && itensFicha.length === 0) {
    homologWarn('2a. ZERO fichas após filtro analisarEstruturaWorkbook', {
      variavel: 'itensFicha',
      arquivo: 'analisarEstruturaWorkbook.ts',
      condicao:
        'abaPareceTabelaFicha(cabecalhos) && !abaPareceQualquerCatalogo(cabecalhos)',
      filtroDetalhe,
    });
  }
  logPipelineEtapa('após filtro estrutural (itensFicha reais)', {
    qtd: itensFicha.length,
    nomes: itensFicha.map((i) => i.nomeAba ?? i.nomeArquivo),
    descartes: filtroDetalhe
      .filter((d) => !d.passaFiltroItensFicha)
      .map((d) => ({
        nome: d.nome,
        regra: 'analisarEstruturaWorkbook.ts filtro itensFicha',
        motivo: String(d.motivoRemocao),
      })),
  });
  const temFichas = itensFicha.length > 0;

  let ingredientes = 0;
  let embalagens = 0;
  for (const c of alta) {
    const n = c.planilha.linhas.length;
    if (c.tipo === 'embalagens') embalagens += n;
    else if (c.tipo === 'ingredientes') ingredientes += n;
    else if (c.tipo === 'misto') {
      // Divide de forma aproximada pela fração de nomes
      const sugestao = sugerirMapeamentoColunas(c.cabecalhos, DEFINICAO_IMPORTACAO_INSUMOS);
      const colNome = colunaPorCampo(sugestao.mapeamento)[CAMPOS_INSUMO.nome];
      const fracao = colNome
        ? fracaoNomesParecemEmbalagem(c.planilha.linhas, colNome)
        : 0.5;
      embalagens += Math.round(n * fracao);
      ingredientes += n - Math.round(n * fracao);
    }
  }

  return {
    mistoConfirmavel: temBaseAlta && temFichas,
    mistoAmbiguo: !temBaseAlta && ambiguos.length > 0 && temFichas,
    somenteFichas: temFichas && catalogos.length === 0,
    catalogos,
    itensFicha,
    contagens: {
      ingredientes,
      embalagens,
      fichas: itensFicha.length,
    },
  };
}

/**
 * Materializa catálogos detectados em uma PlanilhaLida no formato do adapter de insumos.
 * Ignora colunas calculadas como fonte de preço/quantidade.
 */
export function materializarCatalogoParaImportacaoInsumos(
  catalogos: CatalogoComPlanilha[],
): PlanilhaLida | null {
  const uteis = catalogos.filter(
    (c) =>
      c.confianca !== 'baixa' &&
      (c.tipo === 'ingredientes' || c.tipo === 'embalagens' || c.tipo === 'misto'),
  );
  if (uteis.length === 0) return null;

  const cabecalhosPadrao = [
    'Nome',
    'Preço',
    'Quantidade',
    'Unidade',
    'Unidade de Uso',
    'Categoria',
  ];
  const linhas: Record<string, string>[] = [];

  for (const cat of uteis) {
    const cabecalhosFiltrados = cat.cabecalhos.filter((c) => !colunaPareceCalculada(c));
    const sugestao = sugerirMapeamentoColunas(
      cabecalhosFiltrados.length ? cabecalhosFiltrados : cat.cabecalhos,
      DEFINICAO_IMPORTACAO_INSUMOS,
    );
    const porCampo = colunaPorCampo(sugestao.mapeamento);
    const colNome = porCampo[CAMPOS_INSUMO.nome];
    const colPreco = porCampo[CAMPOS_INSUMO.preco];
    const colQtd = porCampo[CAMPOS_INSUMO.quantidade];
    const colUnd = porCampo[CAMPOS_INSUMO.unidade];
    const colUndUso = porCampo[CAMPOS_INSUMO.unidade_uso];
    const colCat = porCampo[CAMPOS_INSUMO.categoria];

    // Preferir coluna de preço que não seja calculada
    let precoCol = colPreco;
    if (precoCol && colunaPareceCalculada(precoCol)) {
      precoCol = cat.cabecalhos.find(
        (c) =>
          !colunaPareceCalculada(c) &&
          (normalizarCabecalho(c).includes('preco') ||
            normalizarCabecalho(c).includes('preço') ||
            normalizarCabecalho(c).includes('valor')),
      );
    }

    // Preferir unidade de compra / embalagem sobre unidade de uso
    let undCol = colUnd;
    const undCompra = cat.cabecalhos.find((c) => {
      const n = normalizarCabecalho(c);
      return n.includes('unidade de compra') || n.includes('unidade compra');
    });
    if (undCompra) undCol = undCompra;

    let undUsoCol = colUndUso;
    if (!undUsoCol) {
      undUsoCol = cat.cabecalhos.find((c) => {
        const n = normalizarCabecalho(c);
        return n.includes('unidade de uso') || n.includes('unidade uso');
      });
    }

    const categoriaPadrao =
      cat.tipo === 'embalagens' ? 'Embalagem' : cat.tipo === 'ingredientes' ? 'Ingrediente' : '';

    for (const lin of cat.planilha.linhas) {
      const nome = colNome ? String(lin[colNome] ?? '').trim() : '';
      if (!nome) continue;
      const preco = precoCol ? String(lin[precoCol] ?? '').trim() : '';
      const qtd = colQtd ? String(lin[colQtd] ?? '').trim() : '';
      const und = undCol ? String(lin[undCol] ?? '').trim() : '';
      const undUso = undUsoCol ? String(lin[undUsoCol] ?? '').trim() : '';
      let categoria = colCat ? String(lin[colCat] ?? '').trim() : '';
      // PRIORIDADE ESTRUTURAL: tipo da região prevalece sobre categoria de negócio
      // (ex.: "Recheios e Caldas") e sobre palavras no nome.
      if (categoriaPadrao) {
        categoria = categoriaPadrao;
      } else {
        const n = normalizarCabecalho(categoria);
        const tipoExplicito =
          n === 'embalagem' || n === 'embalagens'
            ? 'Embalagem'
            : n === 'ingrediente' || n === 'ingredientes'
              ? 'Ingrediente'
              : null;
        if (tipoExplicito) {
          categoria = tipoExplicito;
        } else {
          // Sem estrutura: não classificar pelo nome (ex.: "Nutella (embalagem grande)").
          categoria = '';
        }
      }
      linhas.push({
        Nome: nome,
        Preço: preco,
        Quantidade: qtd,
        Unidade: und,
        'Unidade de Uso': undUso,
        Categoria: categoria,
      });
    }
  }

  if (linhas.length === 0) return null;

  const nomeArquivo = uteis[0]?.nomeArquivo ?? 'catalogo.xlsx';
  return {
    nomeArquivo,
    cabecalhos: cabecalhosPadrao,
    linhas,
    totalLinhasArquivo: linhas.length,
  };
}
