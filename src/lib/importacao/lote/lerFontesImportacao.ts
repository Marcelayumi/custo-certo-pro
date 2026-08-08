import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import {
  detectarIndiceCabecalho,
  linhaMatrizVazia,
} from '@/lib/importacao/detectarCabecalho';
import { normalizarCabecalho } from '@/lib/importacao/texto';
import {
  EXTENSOES_ACEITAS,
  TAMANHO_MAXIMO_ARQUIVO_BYTES,
  type PlanilhaLida,
} from '@/lib/importacao/tiposImportacao';
import type { ItemImportacao, OrigemItemImportacao } from '@/lib/importacao/lote/tiposLote';
import { detectarRegioesTabelaNaMatriz } from '@/lib/importacao/lote/detectarRegioesTabela';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import { linhaPareceAgregacaoResumo } from '@/lib/importacao/lote/linhaAgregacaoResumo';
import { homologLog, homologWarn } from '@/lib/importacao/lote/homologImportLog';
import { logPipelineEtapa, logPipelineErro } from '@/lib/importacao/lote/homologPipelineAudit';
import {
  diagnosticarClassificacaoAba,
  formatarDiagnosticoClassificacaoAba,
} from '@/lib/importacao/lote/diagnosticarClassificacaoAba';
import {
  SINONIMOS_COLUNA_INGREDIENTE,
  SINONIMOS_COLUNA_PRODUTO,
  SINONIMOS_COLUNA_QUANTIDADE,
  SINONIMOS_COLUNA_UNIDADE,
} from '@/lib/importacao/sinonimosColunasImportacao';

export const TAMANHO_MAXIMO_ZIP_BYTES = 25 * 1024 * 1024; // 25 MB

export type CatalogoDetectadoFonte = {
  nomeArquivo: string;
  nomeAba: string;
  cabecalhos: string[];
  /** Presente quando o catálogo pode ser importado sem reenviar o arquivo. */
  planilha?: PlanilhaLida;
  qtdLinhas?: number;
};

/** Abas auxiliares — nunca viram ficha técnica. */
const PADROES_ABA_AUXILIAR = [
  'resumo',
  'resumo de precificacao',
  'dashboard',
  'instrucoes',
  'instruções',
  'capa',
  'totais',
  'observacoes',
  'observações',
  'indice',
  'índice',
  'sumario',
  'sumário',
];

function cabecalhoPareceQuantidadeCompraLocal(cabecalho: string): boolean {
  const n = normalizarCabecalho(cabecalho);
  if (!n) return false;
  return (
    n.includes('embalag') ||
    n.includes('comprad') ||
    n.includes('compra') ||
    n.includes('pacote')
  );
}
const SINONIMOS_COLUNA_NOME_INSUMO = [
  'nome',
  'nome do ingrediente',
  'nome do insumo',
  'descricao',
  'descrição',
];
const SINONIMOS_COLUNA_PRECO = [
  'preco',
  'preço',
  'preco pago',
  'preço pago',
  'valor',
  'custo',
  'preco embalagem',
  'preço embalagem',
  'preco da embalagem',
  'preço da embalagem',
  'custo embalagem',
  'custo da embalagem',
];

export function normalizarNomeAba(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** True quando o nome da aba indica painel auxiliar (não é tabela de ficha). */
export function abaAuxiliarIgnorada(nomeAba: string): boolean {
  const norm = normalizarNomeAba(nomeAba);
  return PADROES_ABA_AUXILIAR.some((p) => norm === p || norm.startsWith(`${p} `) || norm.includes(p));
}

function cabecalhoCombina(cabecalho: string, sinonimos: readonly string[]): boolean {
  const norm = normalizarCabecalho(cabecalho);
  if (!norm) return false;
  const tokens = new Set(norm.split(' ').filter(Boolean));
  return sinonimos.some((s) => {
    const sn = normalizarCabecalho(s);
    if (!sn) return false;
    // Match exato
    if (norm === sn) return true;
    // Cabeçalho começa com o sinônimo completo ("quantidade utilizada" ⊃ "quantidade")
    if (norm.startsWith(`${sn} `)) return true;
    // Sinônimo multi-palavra contido no cabeçalho ("nome do produto")
    if (sn.includes(' ') && norm.includes(sn)) return true;
    // Token único do sinônimo presente como palavra inteira no cabeçalho
    // (evita "nome produto".includes("nome") — causa raiz de Nome→Produto)
    const snTokens = sn.split(' ').filter(Boolean);
    if (snTokens.length === 1 && snTokens[0]!.length >= 3 && tokens.has(snTokens[0]!)) {
      return true;
    }
    return false;
  });
}

/**
 * Catálogo de ingredientes/embalagens: nome + preço/custo + quantidade + unidade, sem coluna Produto.
 * Não deve entrar no fluxo de fichas técnicas.
 */
export function abaPareceCatalogoInsumos(cabecalhos: string[]): boolean {
  if (cabecalhos.length === 0) return false;
  // Match estrito: "Nome" sozinho NÃO é coluna de produto ("nome do produto" sim)
  const temProduto = cabecalhos.some((c) => {
    const norm = normalizarCabecalho(c);
    return (
      norm === 'produto' ||
      norm === 'nome do produto' ||
      norm === 'nome produto' ||
      norm === 'receita' ||
      norm === 'prato' ||
      norm.startsWith('produto ')
    );
  });
  if (temProduto) return false;
  const temNome =
    cabecalhos.some((c) => {
      const norm = normalizarCabecalho(c);
      return (
        norm === 'nome' ||
        norm.startsWith('nome do ') ||
        norm === 'descricao' ||
        norm.startsWith('descricao ')
      );
    }) || cabecalhos.some((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_INGREDIENTE));
  // Match mais estrito no preço: evita "Custo Unitário" / "Custo por Unidade" de fichas/modelos
  const temPreco = cabecalhos.some((c) => {
    const norm = normalizarCabecalho(c);
    if (
      norm.includes('unitario') ||
      norm.includes('total') ||
      norm.includes('utilizado') ||
      norm.includes('custo por')
    ) {
      return false;
    }
    return SINONIMOS_COLUNA_PRECO.some((s) => {
      const sn = normalizarCabecalho(s);
      return norm === sn || norm.startsWith(`${sn} `);
    });
  });
  const temQuantidade = cabecalhos.some((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_QUANTIDADE));
  const temUnidade = cabecalhos.some((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_UNIDADE));
  return temNome && temPreco && temQuantidade && temUnidade;
}

/** Verifica se a aba parece conter tabela de ficha (produto/ingrediente + quantidade/unidade). */
export function abaPareceTabelaFicha(cabecalhos: string[]): boolean {
  if (cabecalhos.length === 0) return false;
  // Catálogo de insumos nunca é ficha — evita "Produto inexistente" na importação de ingredientes
  if (abaPareceCatalogoInsumos(cabecalhos)) return false;
  if (abaPareceCatalogoEmbalagens(cabecalhos)) return false;

  const temIngrediente = cabecalhos.some((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_INGREDIENTE));
  const temQuantidade = cabecalhos.some((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_QUANTIDADE));
  const temUnidade = cabecalhos.some((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_UNIDADE));
  const temProduto = cabecalhos.some((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_PRODUTO));

  // REGRESSÃO (revertida): um if temPrecoCatalogo && !temProduto descartava fichas reais
  // cujo cabeçalho inclui "Custo Total" (ex.: Ingrediente | Quantidade Utilizada | Unidade |
  // Custo Unitário | Custo Total). "custo total".startsWith("custo ") fazia temPrecoCatalogo=true
  // e a aba era ignorada em multi-aba → "Não encontramos dados em …".
  // Comportamento homologado: ficha = (ingrediente|produto) + (quantidade|unidade),
  // desde que NÃO seja catálogo de insumos.
  return (temIngrediente || temProduto) && (temQuantidade || temUnidade);
}

/**
 * "Qtd. da Embalagem" / "Preço da Embalagem" são campos de compra de qualquer
 * catálogo de insumos — não indicam tabela de itens de embalagem.
 */
function colunaPareceCompraEmbalagemGenerica(norm: string): boolean {
  if (!norm.includes('embalag')) return false;
  return (
    norm.includes('qtd') ||
    norm.includes('quantidade') ||
    norm.includes('preco') ||
    norm.includes('preço') ||
    norm.includes('valor') ||
    norm.includes('custo')
  );
}

/**
 * Catálogo tipicamente de embalagens (ex.: Item de Embalagem | Qtd. por Pacote | Preço do Pacote).
 * Conservador: exige sinal claro de embalagem/pacote nos cabeçalhos.
 * Não usa "embalag" em colunas de compra genéricas (Qtd./Preço da Embalagem).
 */
export function abaPareceCatalogoEmbalagens(cabecalhos: string[]): boolean {
  if (cabecalhos.length === 0) return false;
  const norms = cabecalhos.map((c) => normalizarCabecalho(c));
  const temSinalEmbalagem = norms.some((n) => {
    if (colunaPareceCompraEmbalagemGenerica(n)) return false;
    return (
      n === 'item de embalagem' ||
      n.startsWith('item de embal') ||
      n === 'embalagem' ||
      n.startsWith('embalagem ') ||
      n.includes('pacote')
    );
  });
  if (!temSinalEmbalagem) return false;

  const temProdutoFicha = norms.some(
    (n) =>
      n === 'produto' ||
      n === 'nome do produto' ||
      n === 'nome produto' ||
      n === 'receita' ||
      n === 'prato',
  );
  if (temProdutoFicha) return false;

  const temNome = norms.some(
    (n) =>
      n.includes('item') ||
      n.includes('embalag') ||
      n === 'nome' ||
      n.startsWith('nome '),
  );
  const temPreco = norms.some((n) => {
    if (n.includes('unitario') && (n.includes('custo') || n.includes('preco'))) return false;
    if (n.includes('custo total') || n.includes('custo por')) return false;
    return (
      n.includes('preco') ||
      n.includes('preço') ||
      n.includes('valor') ||
      (n.includes('custo') && n.includes('pacote'))
    );
  });
  const temQtd = norms.some(
    (n) =>
      n.includes('qtd') ||
      n.includes('quantidade') ||
      n.includes('pacote') ||
      n.includes('conteudo'),
  );
  return temNome && temPreco && temQtd;
}

export function abaPareceQualquerCatalogo(cabecalhos: string[]): boolean {
  return abaPareceCatalogoInsumos(cabecalhos) || abaPareceCatalogoEmbalagens(cabecalhos);
}

/**
 * Candidato parcial a catálogo (nome + preço, sem qtd/unidade completos).
 * Não classifica automaticamente — só alimenta confirmação ambígua.
 */
export function abaPareceCandidatoCatalogoAmbiguo(cabecalhos: string[]): boolean {
  if (cabecalhos.length === 0) return false;
  if (abaPareceQualquerCatalogo(cabecalhos) || abaPareceTabelaFicha(cabecalhos)) return false;
  const norms = cabecalhos.map((c) => normalizarCabecalho(c));
  const temNome = norms.some(
    (n) =>
      n === 'nome' ||
      n.startsWith('nome ') ||
      n.includes('ingred') ||
      n.includes('insumo') ||
      n.includes('item'),
  );
  const temPreco = norms.some((n) => {
    if (n.includes('unitario') || n.includes('total') || n.includes('utilizado')) return false;
    return n.includes('preco') || n.includes('preço') || n.includes('valor pago') || n === 'valor';
  });
  const temQtd = cabecalhos.some((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_QUANTIDADE));
  const temUnd = cabecalhos.some((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_UNIDADE));
  return temNome && temPreco && !(temQtd && temUnd);
}

export type ErroFonteImportacao = {
  codigo: 'tipo-invalido' | 'tamanho-excedido' | 'arquivo-vazio' | 'leitura-falhou' | 'zip-vazio';
  mensagem: string;
  arquivo?: string;
};

function extensaoArquivo(nome: string): string {
  const i = nome.lastIndexOf('.');
  return i >= 0 ? nome.slice(i).toLowerCase() : '';
}

function nomeSemExtensao(nome: string): string {
  const base = nome.split(/[/\\]/).pop() ?? nome;
  const i = base.lastIndexOf('.');
  return (i > 0 ? base.slice(0, i) : base).trim() || 'Sem nome';
}

function celulaParaTexto(valor: unknown): string {
  if (valor == null) return '';
  if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor);
  return String(valor).trim();
}

function gerarIdItem(prefixo: string, indice: number): string {
  return `${prefixo}-${indice}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Converte uma aba do workbook em PlanilhaLida.
 * Detecta automaticamente a linha de cabeçalho (não assume linha 1)
 * e encerra a leitura ao encontrar uma linha completamente vazia.
 */
export function planilhaDeAba(
  workbook: XLSX.WorkBook,
  nomeAba: string,
  nomeArquivo: string,
): PlanilhaLida | null {
  const sheet = workbook.Sheets[nomeAba];
  if (!sheet) return null;

  // blankrows: true — preserva linhas vazias para encerrar a tabela
  const matriz = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
    raw: false,
  });

  if (!matriz.length) return null;
  return planilhaDeMatriz(matriz, nomeArquivo);
}

/** Constrói PlanilhaLida a partir de matriz já lida (reuso em regiões). */
export function planilhaDeMatriz(
  matriz: unknown[][],
  nomeArquivo: string,
  opcoes?: { indiceCabecalhoFixo?: number; indiceFimExclusivo?: number },
): PlanilhaLida | null {
  if (!matriz.length) return null;

  const { indiceCabecalho } =
    opcoes?.indiceCabecalhoFixo != null
      ? { indiceCabecalho: opcoes.indiceCabecalhoFixo }
      : detectarIndiceCabecalho(matriz);
  const fim = opcoes?.indiceFimExclusivo ?? matriz.length;
  const cabecalhoBruto = ((matriz[indiceCabecalho] ?? []) as unknown[]).map(celulaParaTexto);
  const indicesUteis: number[] = [];
  const cabecalhos: string[] = [];

  cabecalhoBruto.forEach((nome, idx) => {
    if (!nome) return;
    let unico = nome;
    let n = 2;
    while (cabecalhos.includes(unico)) {
      unico = `${nome} (${n})`;
      n += 1;
    }
    cabecalhos.push(unico);
    indicesUteis.push(idx);
  });

  if (cabecalhos.length === 0) return null;

  const colIngrediente = cabecalhos.findIndex((c) =>
    cabecalhoCombina(c, SINONIMOS_COLUNA_INGREDIENTE),
  );
  // Preferir quantidade de receita (Utilizada) sobre compra/embalagem genérica.
  const candidatosQtd = cabecalhos
    .map((c, idx) => ({ c, idx }))
    .filter(({ c }) => cabecalhoCombina(c, SINONIMOS_COLUNA_QUANTIDADE))
    .filter(({ c }) => !cabecalhoPareceQuantidadeCompraLocal(c));
  const colQuantidade =
    candidatosQtd.sort((a, b) => {
      const na = normalizarCabecalho(a.c);
      const nb = normalizarCabecalho(b.c);
      const pa =
        (na.includes('utilizada') || na.includes('usada') || na.includes('receita') ? 100 : 0) +
        na.length;
      const pb =
        (nb.includes('utilizada') || nb.includes('usada') || nb.includes('receita') ? 100 : 0) +
        nb.length;
      return pb - pa;
    })[0]?.idx ??
    cabecalhos.findIndex((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_QUANTIDADE));
  const colUnidade = cabecalhos.findIndex((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_UNIDADE));
  const colProduto = cabecalhos.findIndex((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_PRODUTO));
  /** Ficha por aba (sem coluna Produto): linha incompleta encerra a tabela. */
  const encerrarEmCamposVazios = colProduto < 0 && opcoes?.indiceFimExclusivo == null;

  const linhas: Record<string, string>[] = [];
  let secaoAtual: 'ingredientes' | 'embalagens' = 'ingredientes';
  let cabecalhosAtivos = cabecalhos;
  let indicesAtivos = indicesUteis;
  let colIng = colIngrediente;
  let colQtd = colQuantidade;
  let colUnd = colUnidade;

  const extrairCabecalhosDeLinha = (row: unknown[]) => {
    const bruto = row.map(celulaParaTexto);
    const cabecalhosLocais: string[] = [];
    const indicesLocais: number[] = [];
    bruto.forEach((nome, idx) => {
      if (!nome) return;
      let unico = nome;
      let n = 2;
      while (cabecalhosLocais.includes(unico)) {
        unico = `${nome} (${n})`;
        n += 1;
      }
      cabecalhosLocais.push(unico);
      indicesLocais.push(idx);
    });
    return { cabecalhos: cabecalhosLocais, indicesUteis: indicesLocais };
  };

  const pareceLinhaCabecalhoTabela = (row: unknown[]): boolean => {
    const { cabecalhos: cabs } = extrairCabecalhosDeLinha(row);
    if (cabs.length < 2) return false;
    return cabs.some(
      (c) =>
        cabecalhoCombina(c, SINONIMOS_COLUNA_INGREDIENTE) ||
        cabecalhoCombina(c, SINONIMOS_COLUNA_QUANTIDADE),
    );
  };

  const aplicarCabecalhoLinha = (row: unknown[]): boolean => {
    if (!pareceLinhaCabecalhoTabela(row)) return false;
    const { cabecalhos: novosCab, indicesUteis: novosIdx } = extrairCabecalhosDeLinha(row);
    cabecalhosAtivos = novosCab;
    indicesAtivos = novosIdx;
    colIng = novosCab.findIndex((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_INGREDIENTE));
    const candQtd = novosCab
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => cabecalhoCombina(c, SINONIMOS_COLUNA_QUANTIDADE))
      .filter(({ c }) => !cabecalhoPareceQuantidadeCompraLocal(c));
    colQtd =
      candQtd.sort((a, b) => {
        const na = normalizarCabecalho(a.c);
        const nb = normalizarCabecalho(b.c);
        const pa =
          (na.includes('utilizada') || na.includes('usada') || na.includes('receita') ? 100 : 0) +
          na.length;
        const pb =
          (nb.includes('utilizada') || nb.includes('usada') || nb.includes('receita') ? 100 : 0) +
          nb.length;
        return pb - pa;
      })[0]?.idx ??
      novosCab.findIndex((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_QUANTIDADE));
    colUnd = novosCab.findIndex((c) => cabecalhoCombina(c, SINONIMOS_COLUNA_UNIDADE));
    for (const c of novosCab) {
      if (!cabecalhos.includes(c)) cabecalhos.push(c);
    }
    return true;
  };

  const linhaEhTituloEmbalagens = (row: unknown[]): boolean => {
    const celulas = row.map(celulaParaTexto).filter(Boolean);
    if (celulas.length === 0 || celulas.length > 2) return false;
    const norm = normalizarCabecalho(celulas.join(' '));
    return norm.includes('embalag') && !pareceLinhaCabecalhoTabela(row);
  };

  const haContinuacaoFichaAFrente = (desde: number): boolean => {
    for (let peek = desde; peek < Math.min(fim, desde + 8); peek += 1) {
      const peekRow = (matriz[peek] ?? []) as unknown[];
      if (linhaMatrizVazia(peekRow)) continue;
      return linhaEhTituloEmbalagens(peekRow) || pareceLinhaCabecalhoTabela(peekRow);
    }
    return false;
  };

  for (let r = indiceCabecalho + 1; r < fim; r += 1) {
    const row = (matriz[r] ?? []) as unknown[];

    if (linhaMatrizVazia(row)) {
      if (!encerrarEmCamposVazios) continue;
      if (haContinuacaoFichaAFrente(r + 1)) continue;
      break;
    }

    if (linhaEhTituloEmbalagens(row)) {
      secaoAtual = 'embalagens';
      continue;
    }

    if (secaoAtual === 'embalagens' && aplicarCabecalhoLinha(row)) {
      continue;
    }

    const mapa: Record<string, string> = {};
    indicesAtivos.forEach((colIdx, i) => {
      mapa[cabecalhosAtivos[i]] = celulaParaTexto(row[colIdx]);
    });

    const ing = colIng >= 0 ? mapa[cabecalhosAtivos[colIng]] ?? '' : '';
    const qtd = colQtd >= 0 ? mapa[cabecalhosAtivos[colQtd]] ?? '' : '';
    const und = colUnd >= 0 ? mapa[cabecalhosAtivos[colUnd]] ?? '' : '';

    if (encerrarEmCamposVazios && (colIng >= 0 || colQtd >= 0 || colUnd >= 0)) {
      if (!ing && !qtd && !und) {
        if (haContinuacaoFichaAFrente(r + 1)) continue;
        break;
      }
      if (colIng >= 0 && !ing) {
        if (linhaEhTituloEmbalagens(row)) {
          secaoAtual = 'embalagens';
          continue;
        }
        if (haContinuacaoFichaAFrente(r + 1)) continue;
        break;
      }
      if (colQtd >= 0 && !qtd) break;
      if (colUnd >= 0 && !und) break;
    }

    const temConteudo = Object.values(mapa).some((v) => v);
    if (temConteudo) {
      const nomeLinha =
        (colIng >= 0 ? mapa[cabecalhosAtivos[colIng]] ?? '' : '') ||
        Object.values(mapa).find((v) => String(v).trim()) ||
        '';
      if (linhaPareceAgregacaoResumo(nomeLinha)) {
        continue;
      }
      mapa.__secaoFicha = secaoAtual;
      // Garante que o mapeamento unificado (coluna Ingrediente) enxergue itens da seção Embalagens
      if (secaoAtual === 'embalagens' && colIng >= 0) {
        const nomeItem = mapa[cabecalhosAtivos[colIng]] ?? '';
        if (nomeItem) {
          for (const cab of cabecalhos) {
            const n = normalizarCabecalho(cab);
            if (
              n.includes('ingred') ||
              n.includes('insumo') ||
              n === 'item' ||
              n.startsWith('item ')
            ) {
              if (!mapa[cab]) mapa[cab] = nomeItem;
            }
          }
        }
      }
      // Espelha quantidade da receita entre sinônimos (Quantidade Utilizada ↔ Quantidade),
      // para o mapeamento unificado não zerar qtd quando há empate de cabeçalhos entre seções.
      const qtdValor = colQtd >= 0 ? String(mapa[cabecalhosAtivos[colQtd]] ?? '').trim() : '';
      if (qtdValor) {
        for (const cab of cabecalhos) {
          if (!cabecalhoCombina(cab, SINONIMOS_COLUNA_QUANTIDADE)) continue;
          if (cabecalhoPareceQuantidadeCompraLocal(cab)) continue;
          if (!mapa[cab]) mapa[cab] = qtdValor;
        }
      }
      linhas.push(mapa);
    }
  }

  if (linhas.length === 0) return null;

  return {
    nomeArquivo,
    cabecalhos,
    linhas,
    totalLinhasArquivo: Math.max(0, fim - indiceCabecalho - 1),
  };
}

function matrizDaAba(
  workbook: XLSX.WorkBook,
  nomeAba: string,
): unknown[][] | null {
  const sheet = workbook.Sheets[nomeAba];
  if (!sheet) return null;
  const matriz = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
    raw: false,
  });
  return matriz.length ? matriz : null;
}

function pushItemFicha(
  itens: ItemImportacao[],
  planilha: PlanilhaLida,
  opts: {
    idPrefixo: string;
    idx: number;
    nomeArquivo: string;
    nomeAba: string;
    multiAba: boolean;
    origem: OrigemItemImportacao;
    matrizCompleta?: unknown[][];
  },
) {
  const temColunaProduto = planilha.cabecalhos.some((c) =>
    cabecalhoCombina(c, SINONIMOS_COLUNA_PRODUTO),
  );
  const temColunaIngrediente = planilha.cabecalhos.some((c) =>
    cabecalhoCombina(c, SINONIMOS_COLUNA_INGREDIENTE),
  );
  const fichaSemProduto =
    abaPareceTabelaFicha(planilha.cabecalhos) && !temColunaProduto && temColunaIngrediente;

  const soEmbalagem = planilha.cabecalhos.some((c) => {
    const n = normalizarCabecalho(c);
    return n.includes('embalag');
  }) && !planilha.cabecalhos.some((c) => {
    const n = normalizarCabecalho(c);
    return n.includes('ingred') || n.includes('insumo') || n.includes('materia');
  });

  if (soEmbalagem) {
    for (const linha of planilha.linhas) {
      if (!linha.__secaoFicha) linha.__secaoFicha = 'embalagens';
    }
  }

  const interpretacaoReceita = opts.matrizCompleta
    ? interpretarEstruturaReceitaDaMatriz(opts.matrizCompleta)
    : undefined;

  itens.push({
    id: gerarIdItem(opts.idPrefixo, opts.idx),
    nomeArquivo: opts.nomeArquivo,
    nomeAba: opts.multiAba ? opts.nomeAba : undefined,
    nomeProdutoSugerido: fichaSemProduto
      ? opts.multiAba
        ? opts.nomeAba.trim()
        : opts.nomeAba.trim() || nomeSemExtensao(opts.nomeArquivo)
      : '',
    origem: opts.multiAba ? 'aba' : opts.origem,
    planilha,
    interpretacaoReceita,
  });
  homologLog('1f+. pushItemFicha', {
    nomeAba: opts.nomeAba,
    temColunaProduto,
    temColunaIngrediente,
    fichaSemProduto,
    nomeProdutoSugerido: fichaSemProduto
      ? opts.multiAba
        ? opts.nomeAba.trim()
        : opts.nomeAba.trim() || nomeSemExtensao(opts.nomeArquivo)
      : '',
    cabecalhos: planilha.cabecalhos,
    qtdLinhas: planilha.linhas.length,
  });
}

/** Expõe o extrator de workbook para testes e reuso (sem File/arrayBuffer). */
export function extrairItensDeWorkbook(
  workbook: XLSX.WorkBook,
  nomeArquivo: string,
  origem: OrigemItemImportacao = 'arquivo',
  idPrefixo = 'wb',
): { itens: ItemImportacao[]; catalogosDetectados: CatalogoDetectadoFonte[] } {
  return workbookParaItens(workbook, nomeArquivo, origem, idPrefixo);
}

function workbookParaItens(
  workbook: XLSX.WorkBook,
  nomeArquivo: string,
  origem: OrigemItemImportacao,
  idPrefixo: string,
): { itens: ItemImportacao[]; catalogosDetectados: CatalogoDetectadoFonte[] } {
  const abas = workbook.SheetNames ?? [];
  const itens: ItemImportacao[] = [];
  const catalogosDetectados: CatalogoDetectadoFonte[] = [];
  const multiAba = abas.length > 1;
  let idxGlobal = 0;

  homologLog('1. Workbook carregado', {
    nomeArquivo,
    qtdAbas: abas.length,
    nomesAbas: [...abas],
    multiAba,
  });

  abas.forEach((nomeAba) => {
    if (multiAba && abaAuxiliarIgnorada(nomeAba)) {
      homologLog('1b. Aba auxiliar ignorada', { nomeAba });
      return;
    }

    const rotuloArquivo = multiAba ? `${nomeArquivo} · ${nomeAba}` : nomeArquivo;
    const matriz = matrizDaAba(workbook, nomeAba);
    if (!matriz) {
      homologWarn('1c. Aba sem matriz', { nomeAba });
      return;
    }

    // Caminho novo (conservador): múltiplas tabelas na mesma aba
    const regioes = detectarRegioesTabelaNaMatriz(matriz);
    if (regioes.length >= 2) {
      homologLog('1d. Aba com múltiplas regiões', {
        nomeAba,
        qtdRegioes: regioes.length,
        cabecalhos: regioes.map((r) => r.cabecalhos),
      });
      // Se as regiões são seções da MESMA ficha (ingredientes + embalagens),
      // preferir planilhaDeMatriz (homologado, com __secaoFicha) em vez de fatiar.
      const soSecoesMesmaFicha =
        !regioes.some((r) => abaPareceQualquerCatalogo(r.cabecalhos)) &&
        regioes.every((r) => abaPareceTabelaFicha(r.cabecalhos)) &&
        regioes.some((r) =>
          r.cabecalhos.some((c) => {
            const n = normalizarCabecalho(c);
            return n.includes('ingred') || n.includes('insumo') || n.includes('materia');
          }),
        ) &&
        regioes.some((r) =>
          r.cabecalhos.some((c) => {
            const n = normalizarCabecalho(c);
            return n.includes('embalag') || n.startsWith('item de embal');
          }),
        );

      if (soSecoesMesmaFicha) {
        const planilha = planilhaDeMatriz(matriz, rotuloArquivo);
        if (planilha && abaPareceTabelaFicha(planilha.cabecalhos)) {
          pushItemFicha(itens, planilha, {
            idPrefixo,
            idx: idxGlobal++,
            nomeArquivo,
            nomeAba,
            multiAba,
            origem,
            matrizCompleta: matriz,
          });
          homologLog('1e. Aba → ficha (seções unidas)', { nomeAba, linhas: planilha.linhas.length });
        }
        return;
      }

      for (const reg of regioes) {
        const planilha: PlanilhaLida = {
          nomeArquivo: rotuloArquivo,
          cabecalhos: reg.cabecalhos,
          linhas: reg.linhas,
          totalLinhasArquivo: reg.linhas.length,
        };
        if (abaPareceQualquerCatalogo(planilha.cabecalhos)) {
          catalogosDetectados.push({
            nomeArquivo,
            nomeAba,
            cabecalhos: [...planilha.cabecalhos],
            planilha,
            qtdLinhas: planilha.linhas.length,
          });
          homologLog('1e. Região → catálogo', { nomeAba, cabecalhos: planilha.cabecalhos });
          continue;
        }
        if (abaPareceCandidatoCatalogoAmbiguo(planilha.cabecalhos)) {
          catalogosDetectados.push({
            nomeArquivo,
            nomeAba,
            cabecalhos: [...planilha.cabecalhos],
            planilha,
            qtdLinhas: planilha.linhas.length,
          });
          homologLog('1e. Região → catálogo ambíguo (NÃO vira ficha)', {
            nomeAba,
            cabecalhos: planilha.cabecalhos,
          });
          continue;
        }
        if (abaPareceTabelaFicha(planilha.cabecalhos)) {
          pushItemFicha(itens, planilha, {
            idPrefixo,
            idx: idxGlobal++,
            nomeArquivo,
            nomeAba,
            multiAba,
            origem,
            matrizCompleta: matriz,
          });
          homologLog('1e. Região → ficha', { nomeAba, cabecalhos: planilha.cabecalhos });
        } else {
          homologWarn('1e. Região descartada (nem catálogo nem ficha)', {
            nomeAba,
            cabecalhos: planilha.cabecalhos,
          });
        }
      }
      return;
    }

    // Caminho homologado: uma tabela por aba
    const planilha = planilhaDeMatriz(matriz, rotuloArquivo);
    if (!planilha) {
      homologWarn('1f. planilhaDeMatriz retornou null', { nomeAba });
      return;
    }

    const flags = {
      catalogoInsumos: abaPareceCatalogoInsumos(planilha.cabecalhos),
      catalogoEmbalagens: abaPareceCatalogoEmbalagens(planilha.cabecalhos),
      qualquerCatalogo: abaPareceQualquerCatalogo(planilha.cabecalhos),
      candidatoAmbiguo: abaPareceCandidatoCatalogoAmbiguo(planilha.cabecalhos),
      tabelaFicha: abaPareceTabelaFicha(planilha.cabecalhos),
      cabecalhos: planilha.cabecalhos,
      qtdLinhas: planilha.linhas.length,
    };

    if (abaPareceQualquerCatalogo(planilha.cabecalhos)) {
      catalogosDetectados.push({
        nomeArquivo,
        nomeAba,
        cabecalhos: [...planilha.cabecalhos],
        planilha,
        qtdLinhas: planilha.linhas.length,
      });
      if (multiAba) {
        homologLog('1f. Aba → catálogo (multi-aba, não vira item ainda)', {
          nomeAba,
          ...flags,
        });
        return; // em multi-aba, catálogo auxiliar não vira item de ficha
      }
      itens.push({
        id: gerarIdItem(idPrefixo, idxGlobal++),
        nomeArquivo,
        nomeAba: undefined,
        nomeProdutoSugerido: '',
        origem,
        planilha,
      });
      homologLog('1f. Aba → catálogo (aba única, vira item)', { nomeAba, ...flags });
      return;
    }
    if (multiAba && abaPareceCandidatoCatalogoAmbiguo(planilha.cabecalhos)) {
      catalogosDetectados.push({
        nomeArquivo,
        nomeAba,
        cabecalhos: [...planilha.cabecalhos],
        planilha,
        qtdLinhas: planilha.linhas.length,
      });
      homologWarn('1f. Aba → candidato ambíguo (DESCARTADA como ficha)', {
        nomeAba,
        ...flags,
        diagnostico: formatarDiagnosticoClassificacaoAba(
          nomeAba,
          diagnosticarClassificacaoAba(planilha.cabecalhos),
        ),
      });
      return;
    }
    if (!abaPareceTabelaFicha(planilha.cabecalhos)) {
      if (multiAba) {
        homologWarn('1f. Aba descartada (não parece ficha, multi-aba)', {
          nomeAba,
          ...flags,
          diagnostico: formatarDiagnosticoClassificacaoAba(
            nomeAba,
            diagnosticarClassificacaoAba(planilha.cabecalhos),
          ),
        });
        return;
      }
    }

    if (multiAba && !abaPareceTabelaFicha(planilha.cabecalhos)) {
      homologWarn('1f. Aba descartada (guard duplo não-ficha)', { nomeAba, ...flags });
      return;
    }

    pushItemFicha(itens, planilha, {
      idPrefixo,
      idx: idxGlobal++,
      nomeArquivo,
      nomeAba,
      multiAba,
      origem,
      matrizCompleta: matriz,
    });
    homologLog('1f. Aba → item ficha', { nomeAba, ...flags });
  });

  // Arquivo só com catálogo (ex.: ingredientes) em multi-aba: o catálogo era
  // detectado mas não virava item → "Não encontramos dados". Promove para item.
  if (itens.length === 0 && catalogosDetectados.length > 0) {
    homologWarn('1g. PROMOÇÃO de catálogos → itens (itens estava vazio)', {
      qtdCatalogos: catalogosDetectados.length,
      abasCatalogo: catalogosDetectados.map((c) => c.nomeAba),
    });
    for (const cat of catalogosDetectados) {
      if (!cat.planilha) continue;
      itens.push({
        id: gerarIdItem(idPrefixo, idxGlobal++),
        nomeArquivo: cat.nomeArquivo,
        nomeAba: abas.length > 1 ? cat.nomeAba : undefined,
        nomeProdutoSugerido: '',
        origem: abas.length > 1 ? 'aba' : origem,
        planilha: cat.planilha,
      });
    }
  }

  homologLog('2. Após analisar workbook', {
    nomeArquivo,
    qtdItens: itens.length,
    nomesItens: itens.map((i) => i.nomeAba ?? i.nomeArquivo),
    nomeProdutoSugeridoPorItem: itens.map((i) => ({
      aba: i.nomeAba ?? i.nomeArquivo,
      nomeProdutoSugerido: i.nomeProdutoSugerido,
      cabecalhos: i.planilha.cabecalhos,
      qtdLinhas: i.planilha.linhas.length,
    })),
    qtdCatalogos: catalogosDetectados.length,
    abasCatalogo: catalogosDetectados.map((c) => c.nomeAba),
    cabecalhosCatalogo: catalogosDetectados.map((c) => c.cabecalhos),
  });
  logPipelineEtapa('após leitura/classificação do workbook', {
    qtd: itens.length,
    nomes: itens.map((i) => i.nomeAba ?? i.nomeArquivo),
    extra: {
      qtdCatalogos: catalogosDetectados.length,
      nomeProdutoSugerido: itens.map((i) => ({
        nome: i.nomeAba ?? i.nomeArquivo,
        sug: i.nomeProdutoSugerido,
      })),
    },
  });

  return { itens, catalogosDetectados };
}

/** Mensagem orientativa quando nenhuma tabela compatível é encontrada (só UX). */
export function mensagemPlanilhaSemDadosReconhecidos(nomeArquivo: string): string {
  return (
    `Não encontramos uma tabela compatível em "${nomeArquivo}".\n\n` +
    'Verifique se existe uma tabela contendo colunas como:\n' +
    '• Ingrediente\n' +
    '• Unidade\n' +
    '• Quantidade\n' +
    '• Preço\n\n' +
    'Você também pode baixar o Modelo Oficial do CustoCerto para comparar.'
  );
}

async function lerWorkbookDeBuffer(buffer: ArrayBuffer): Promise<XLSX.WorkBook> {
  return XLSX.read(buffer, { type: 'array', raw: false, codepage: 65001 });
}

export function validarArquivoFonte(arquivo: File): ErroFonteImportacao | null {
  const ext = extensaoArquivo(arquivo.name);
  const aceitas = [...EXTENSOES_ACEITAS, '.zip'] as string[];
  if (!aceitas.includes(ext)) {
    return {
      codigo: 'tipo-invalido',
      mensagem: 'Use arquivos Excel (.xlsx), CSV (.csv) ou um ZIP (.zip).',
      arquivo: arquivo.name,
    };
  }
  const max = ext === '.zip' ? TAMANHO_MAXIMO_ZIP_BYTES : TAMANHO_MAXIMO_ARQUIVO_BYTES;
  if (arquivo.size > max) {
    return {
      codigo: 'tamanho-excedido',
      mensagem:
        ext === '.zip'
          ? 'O ZIP é muito grande. O tamanho máximo é 25 MB.'
          : 'O arquivo é muito grande. O tamanho máximo é 5 MB.',
      arquivo: arquivo.name,
    };
  }
  if (arquivo.size === 0) {
    return {
      codigo: 'arquivo-vazio',
      mensagem: 'O arquivo está vazio.',
      arquivo: arquivo.name,
    };
  }
  return null;
}

async function expandirZip(
  arquivo: File,
  idBase: number,
): Promise<{ itens: ItemImportacao[]; catalogosDetectados: CatalogoDetectadoFonte[] }> {
  const buffer = await arquivo.arrayBuffer();
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error(`Não foi possível abrir o ZIP "${arquivo.name}".`);
  }

  const entradas = Object.values(zip.files).filter(
    (f) => !f.dir && !f.name.startsWith('__MACOSX/') && !f.name.includes('/.'),
  );

  const itens: ItemImportacao[] = [];
  const catalogosDetectados: CatalogoDetectadoFonte[] = [];
  let seq = 0;

  for (const entrada of entradas) {
    const nome = entrada.name.split('/').pop() ?? entrada.name;
    const ext = extensaoArquivo(nome);
    if (!EXTENSOES_ACEITAS.includes(ext as (typeof EXTENSOES_ACEITAS)[number])) continue;

    const conteudo = await entrada.async('arraybuffer');
    if (conteudo.byteLength === 0) continue;
    if (conteudo.byteLength > TAMANHO_MAXIMO_ARQUIVO_BYTES) continue;

    try {
      const workbook = await lerWorkbookDeBuffer(conteudo);
      const gerados = workbookParaItens(workbook, nome, 'zip', `zip-${idBase}-${seq}`);
      itens.push(
        ...gerados.itens.map((item) => ({
          ...item,
          origem: 'zip' as const,
          nomeArquivo: `${arquivo.name} → ${item.nomeArquivo}`,
        })),
      );
      catalogosDetectados.push(
        ...gerados.catalogosDetectados.map((c) => ({
          ...c,
          nomeArquivo: `${arquivo.name} → ${c.nomeArquivo}`,
        })),
      );
      seq += 1;
    } catch {
      // ignora arquivos internos inválidos sem abortar o lote
    }
  }

  if (itens.length === 0) {
    throw new Error(
      `O ZIP "${arquivo.name}" não contém planilhas .xlsx ou .csv utilizáveis.`,
    );
  }

  return { itens, catalogosDetectados };
}

async function expandirPlanilha(
  arquivo: File,
  idBase: number,
): Promise<{ itens: ItemImportacao[]; catalogosDetectados: CatalogoDetectadoFonte[] }> {
  const buffer = await arquivo.arrayBuffer();
  let workbook: XLSX.WorkBook;
  try {
    workbook = await lerWorkbookDeBuffer(buffer);
  } catch {
    throw new Error(`Não foi possível ler "${arquivo.name}".`);
  }
  const gerados = workbookParaItens(workbook, arquivo.name, 'arquivo', `arq-${idBase}`);
  if (gerados.itens.length === 0) {
    if (gerados.catalogosDetectados.length > 0) {
      // Catálogos sem planilha materializada — não deveria ocorrer após promoção.
      console.warn(
        '[importacao] Catálogos detectados sem itens materializados:',
        arquivo.name,
        gerados.catalogosDetectados.map((c) => c.nomeAba),
      );
    }
    throw new Error(mensagemPlanilhaSemDadosReconhecidos(arquivo.name));
  }
  return gerados;
}

/**
 * Expande uma lista de arquivos em itens de importação.
 * - Vários arquivos → um ou mais itens cada
 * - ZIP → extrai planilhas internas
 * - Excel multi-aba → uma ficha por aba
 * - Catálogos de ingredientes em multi-aba são reportados (não viram ficha)
 */
export async function expandirFontesImportacao(arquivos: File[]): Promise<{
  itens: ItemImportacao[];
  avisos: string[];
  catalogosDetectados: CatalogoDetectadoFonte[];
}> {
  if (arquivos.length === 0) {
    throw new Error('Selecione ao menos um arquivo.');
  }

  const avisos: string[] = [];
  const itens: ItemImportacao[] = [];
  const catalogosDetectados: CatalogoDetectadoFonte[] = [];

  for (let i = 0; i < arquivos.length; i += 1) {
    const arquivo = arquivos[i];
    const erro = validarArquivoFonte(arquivo);
    if (erro) {
      avisos.push(`${arquivo.name}: ${erro.mensagem}`);
      continue;
    }

    const ext = extensaoArquivo(arquivo.name);
    try {
      if (ext === '.zip') {
        const doZip = await expandirZip(arquivo, i);
        itens.push(...doZip.itens);
        catalogosDetectados.push(...doZip.catalogosDetectados);
      } else {
        const daPlanilha = await expandirPlanilha(arquivo, i);
        itens.push(...daPlanilha.itens);
        catalogosDetectados.push(...daPlanilha.catalogosDetectados);
      }
    } catch (err) {
      logPipelineErro(`expandirFontesImportacao(${arquivo.name})`, err);
      const msg = err instanceof Error ? err.message : `Falha ao ler ${arquivo.name}`;
      avisos.push(msg);
    }
  }

  if (itens.length === 0) {
    if (catalogosDetectados.length > 0) {
      // Segurança: catálogo detectado deve ter sido promovido a item.
      console.warn(
        '[importacao] Catálogos detectados mas nenhum item retornado:',
        catalogosDetectados.map((c) => `${c.nomeArquivo}·${c.nomeAba}`),
      );
    }
    throw new Error(
      avisos[0] ??
        mensagemPlanilhaSemDadosReconhecidos(
          arquivos.length === 1 ? arquivos[0]!.name : 'os arquivos enviados',
        ),
    );
  }

  return { itens, avisos, catalogosDetectados };
}

/** True quando o lote justifica o fluxo de múltiplas fichas. */
export function deveUsarFluxoFichasLote(itens: ItemImportacao[]): boolean {
  if (itens.length === 0) return false;
  // Catálogos no mesmo pacote não bloqueiam o lote — filtra e avalia só fichas.
  const itensFicha = itens.filter(
    (i) =>
      !abaPareceQualquerCatalogo(i.planilha.cabecalhos) &&
      abaPareceTabelaFicha(i.planilha.cabecalhos),
  );
  if (itensFicha.length === 0) return false;
  if (itensFicha.length > 1) return true;
  if (itensFicha[0]!.origem === 'aba') return true;
  if (itensFicha[0]!.origem === 'zip') return true;
  // Uma aba/arquivo de ficha sem coluna Produto (nome da aba = produto)
  if (itensFicha[0]!.nomeProdutoSugerido) return true;
  // Um único arquivo com coluna Produto e várias linhas → fluxo de lote (agrupa por produto)
  const temColunaProduto = itensFicha[0]!.planilha.cabecalhos.some((c) =>
    cabecalhoCombina(c, SINONIMOS_COLUNA_PRODUTO),
  );
  if (temColunaProduto && itensFicha[0]!.planilha.linhas.length > 0) return true;
  return false;
}

/**
 * Decisão de orquestração pós-expansão (só roteamento — não altera parser).
 * Garante: catálogo sozinho → unitário; catálogo+fichas → misto; fichas → lote.
 */
export type RoteamentoFontesImportacao =
  | { tipo: 'misto-confirmavel' }
  | { tipo: 'misto-ambiguo' }
  | { tipo: 'lote-fichas' }
  | { tipo: 'unitario-catalogo' }
  | { tipo: 'unitario-planilha' };

export function decidirRoteamentoFontesImportacao(input: {
  itens: ItemImportacao[];
  mistoConfirmavel: boolean;
  mistoAmbiguo: boolean;
  qtdCatalogosUteis: number;
  qtdFichasReais: number;
}): RoteamentoFontesImportacao {
  const { mistoConfirmavel, mistoAmbiguo, qtdCatalogosUteis, qtdFichasReais, itens } = input;

  let tipo: RoteamentoFontesImportacao['tipo'];
  let motivo: string;

  // Catálogo + fichas: nunca engolir fichas no unitário de insumos
  if (qtdCatalogosUteis > 0 && qtdFichasReais > 0) {
    if (mistoConfirmavel) {
      tipo = 'misto-confirmavel';
      motivo = 'qtdCatalogosUteis>0 && qtdFichasReais>0 && mistoConfirmavel';
    } else if (mistoAmbiguo) {
      tipo = 'misto-ambiguo';
      motivo = 'qtdCatalogosUteis>0 && qtdFichasReais>0 && mistoAmbiguo';
    } else {
      tipo = 'misto-confirmavel'; // Base presente com fichas mesmo sem flag misto
      motivo =
        'qtdCatalogosUteis>0 && qtdFichasReais>0 (fallback misto-confirmavel sem flag)';
    }
  } else if (mistoConfirmavel) {
    tipo = 'misto-confirmavel';
    motivo = 'mistoConfirmavel=true';
  } else if (mistoAmbiguo) {
    tipo = 'misto-ambiguo';
    motivo = 'mistoAmbiguo=true';
  } else if (deveUsarFluxoFichasLote(itens) || qtdFichasReais > 0) {
    tipo = 'lote-fichas';
    motivo =
      qtdFichasReais > 0
        ? 'qtdFichasReais>0'
        : 'deveUsarFluxoFichasLote(itens)=true';
  } else if (qtdCatalogosUteis > 0) {
    tipo = 'unitario-catalogo';
    motivo = 'qtdCatalogosUteis>0 && qtdFichasReais=0';
  } else {
    tipo = 'unitario-planilha';
    motivo = 'fallback unitario-planilha (sem catálogo útil nem fichas)';
  }

  homologLog('3. decidirRoteamentoFontesImportacao (função)', {
    input: {
      qtdItens: itens.length,
      mistoConfirmavel,
      mistoAmbiguo,
      qtdCatalogosUteis,
      qtdFichasReais,
    },
    resultado: tipo,
    motivo,
    qtdFichasReais,
    qtdCatalogos: qtdCatalogosUteis,
  });

  return { tipo };
}
