/**
 * Interpretação semântica de planilhas de ficha / precificação.
 * Detectar → medir confiança → não inventar. Não copia cálculos oficiais.
 */

import { parseQuantidadeFlexivel } from '@/lib/importacao/correcoesInteligentes/numeroPorExtenso';
import { linhaPareceAgregacaoResumo } from '@/lib/importacao/lote/linhaAgregacaoResumo';
import { normalizarCabecalho, normalizarTexto } from '@/lib/importacao/texto';
import { parseUnidadeImportacao } from '@/lib/importacao/tipos/insumos';
import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';

export type ConfiancaDeteccao = 'alta' | 'media' | 'baixa' | 'nao-identificado';

export type ModoProducaoInterpretado = 'lote' | 'unitaria' | 'indefinido';

export type CampoDetectadoNumerico = {
  valor: number;
  unidade?: UnidadeCompra | string | null;
  rotuloEncontrado: string;
  confianca: ConfiancaDeteccao;
  /** Valor bruto na planilha (conferência). */
  brutoPlanilha: string;
};

export type ValorReferenciaPlanilha = {
  rotulo: string;
  valorTexto: string;
  tipo:
    | 'custo-total'
    | 'custo-unitario'
    | 'margem'
    | 'markup'
    | 'preco-sugerido'
    | 'preco-venda'
    | 'outro-calculado';
};

export type InterpretacaoEstruturaReceita = {
  rendimento: CampoDetectadoNumerico | null;
  tempoPreparoMinutos: CampoDetectadoNumerico | null;
  modoProducao: ModoProducaoInterpretado;
  custosIndiretosDetectados: string[];
  maoDeObraDetectada: boolean;
  valoresReferencia: ValorReferenciaPlanilha[];
  /** Itens do bloco embalagens detectados fora da tabela principal (quando aplicável). */
  embalagensExtras: Array<{
    nome: string;
    quantidade: number;
    unidade: UnidadeCompra;
    bruto: string;
  }>;
};

const SINONIMOS_RENDIMENTO = [
  'rendimento',
  'rendimento da receita',
  'rendimento receita',
  'rende',
  'produz',
  'producao',
  'produção',
  'unidades produzidas',
  'quantidade produzida',
  'porcoes',
  'porções',
  'porcoes produzidas',
  'porções produzidas',
];

const SINONIMOS_TEMPO = [
  'tempo de preparo',
  'tempo de producao',
  'tempo de produção',
  'tempo preparo',
  'tempo producao',
  'tempo produção',
  'minutos de preparo',
  'duracao',
  'duração',
  'tempo',
];

const SINONIMOS_CUSTO_INDIRETO_TITULO = [
  'custos indiretos',
  'custo indireto',
  'custos fixos',
  'custo fixo',
  'despesas indiretas',
];

const SINONIMOS_MAO_OBRA = [
  'mao de obra',
  'mão de obra',
  'valor da hora',
  'custo da mao de obra',
  'custo da mão de obra',
  'hora trabalhada',
  'custo hora',
  'valor hora',
];

const PADROES_REFERENCIA: Array<{
  tipo: ValorReferenciaPlanilha['tipo'];
  sinonimos: string[];
}> = [
  { tipo: 'custo-total', sinonimos: ['custo total', 'custo da receita', 'custo receita'] },
  {
    tipo: 'custo-unitario',
    sinonimos: ['custo unitario', 'custo unitário', 'custo por unidade', 'custo/unidade'],
  },
  { tipo: 'margem', sinonimos: ['margem', 'margem de lucro', 'margem %'] },
  { tipo: 'markup', sinonimos: ['markup', 'mark up', 'mark-up'] },
  {
    tipo: 'preco-sugerido',
    sinonimos: ['preco sugerido', 'preço sugerido', 'preco sugerido de venda'],
  },
  {
    tipo: 'preco-venda',
    sinonimos: ['preco de venda', 'preço de venda', 'preco final', 'preço final'],
  },
];

function celulaTexto(valor: unknown): string {
  if (valor == null) return '';
  if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor);
  return String(valor).trim();
}

function rotuloCasaCom(rotulo: string, sinonimos: string[]): boolean {
  const n = normalizarCabecalho(rotulo);
  if (!n) return false;
  return sinonimos.some((s) => {
    const sn = normalizarCabecalho(s);
    return n === sn || n.includes(sn) || sn.includes(n);
  });
}

function extrairNumeroEUnidade(texto: string): {
  valor: number | null;
  unidade: UnidadeCompra | null;
  bruto: string;
} {
  const bruto = texto.trim();
  if (!bruto) return { valor: null, unidade: null, bruto };
  const und = parseUnidadeImportacao(bruto);
  // Evita "60 un 8,40" → 608.4 (parseNumeroBr remove espaços e concatena dígitos).
  const limpo = bruto.replace(/[a-zA-Z%$R]+/gi, ' ').trim();
  const primeiroToken = limpo.split(/\s+/).filter(Boolean)[0] ?? '';
  const num =
    (primeiroToken ? parseQuantidadeFlexivel(primeiroToken) : null) ??
    parseQuantidadeFlexivel(limpo) ??
    parseQuantidadeFlexivel(bruto);
  return { valor: num, unidade: und, bruto };
}

/**
 * Em seção de embalagens com várias colunas (qtd | un | custo unit. | custo total),
 * usa só a célula de quantidade — nunca junta custo financeiro na mesma string.
 */
function textoQuantidadeDaLinhaTabela(celulas: string[]): string {
  if (celulas.length >= 2) {
    const candidata = (celulas[1] ?? '').trim();
    if (candidata && parseQuantidadeFlexivel(candidata) != null) {
      return candidata;
    }
  }
  return celulas.slice(1).join(' ').trim();
}

function classificarConfiancaRendimento(rotulo: string): ConfiancaDeteccao {
  const n = normalizarCabecalho(rotulo);
  if (
    n.includes('rendimento') ||
    n.includes('porcoes produzidas') ||
    n.includes('unidades produzidas') ||
    n.includes('quantidade produzida')
  ) {
    return 'alta';
  }
  if (n === 'producao' || n === 'produção' || n === 'produz' || n === 'rende' || n === 'porcoes' || n === 'porções') {
    return 'media';
  }
  return 'baixa';
}

function classificarConfiancaTempo(rotulo: string): ConfiancaDeteccao {
  const n = normalizarCabecalho(rotulo);
  if (n.includes('tempo de preparo') || n.includes('tempo de producao') || n.includes('minutos de preparo')) {
    return 'alta';
  }
  if (n.includes('tempo') || n.includes('duracao') || n.includes('duração')) return 'media';
  return 'baixa';
}

function modoProducaoDeRendimento(
  rendimento: CampoDetectadoNumerico | null,
): ModoProducaoInterpretado {
  if (!rendimento || rendimento.confianca === 'nao-identificado') return 'indefinido';
  if (rendimento.confianca === 'baixa') return 'indefinido';
  if (rendimento.valor > 1) return 'lote';
  if (rendimento.valor === 1) return 'unitaria';
  return 'indefinido';
}

/**
 * Varre matriz completa (incluindo linhas acima/abaixo da tabela) em busca de
 * metadados semânticos. Não classifica número isolado como rendimento.
 */
export function interpretarEstruturaReceitaDaMatriz(
  matriz: unknown[][],
): InterpretacaoEstruturaReceita {
  let rendimento: CampoDetectadoNumerico | null = null;
  let tempoPreparoMinutos: CampoDetectadoNumerico | null = null;
  const custosIndiretosDetectados: string[] = [];
  let maoDeObraDetectada = false;
  const valoresReferencia: ValorReferenciaPlanilha[] = [];
  const embalagensExtras: InterpretacaoEstruturaReceita['embalagensExtras'] = [];
  let emSecaoCustosIndiretos = false;
  let emSecaoEmbalagens = false;

  for (let r = 0; r < matriz.length; r += 1) {
    const row = (matriz[r] ?? []) as unknown[];
    const celulas = row.map(celulaTexto).filter((c) => c.length > 0);
    if (celulas.length === 0) {
      emSecaoEmbalagens = false;
      continue;
    }

    const linhaJunta = celulas.join(' | ');
    const primeira = celulas[0] ?? '';

    if (rotuloCasaCom(primeira, ['embalagens', 'embalagem', 'itens de embalagem'])) {
      emSecaoEmbalagens = true;
      emSecaoCustosIndiretos = false;
      // Se a própria linha já tem item+qtd, trata abaixo
      if (celulas.length <= 2 && !parseQuantidadeFlexivel(celulas[1] ?? '')) continue;
    }

    if (rotuloCasaCom(primeira, SINONIMOS_CUSTO_INDIRETO_TITULO) && celulas.length <= 2) {
      emSecaoCustosIndiretos = true;
      emSecaoEmbalagens = false;
      continue;
    }

    if (rotuloCasaCom(linhaJunta, SINONIMOS_MAO_OBRA) || rotuloCasaCom(primeira, SINONIMOS_MAO_OBRA)) {
      maoDeObraDetectada = true;
    }

    // Par rótulo | valor (2+ células)
    if (celulas.length >= 2) {
      const rotulo = celulas[0]!;
      const valorTxt = celulas.slice(1).join(' ').trim();
      const { valor, unidade, bruto } = extrairNumeroEUnidade(valorTxt);

      if (valor != null && valor > 0 && rotuloCasaCom(rotulo, SINONIMOS_RENDIMENTO)) {
        const conf = classificarConfiancaRendimento(rotulo);
        if (!rendimento || prioridadeConfianca(conf) > prioridadeConfianca(rendimento.confianca)) {
          rendimento = {
            valor,
            unidade: unidade ?? 'unidade',
            rotuloEncontrado: rotulo,
            confianca: conf,
            brutoPlanilha: bruto,
          };
        }
      }

      if (valor != null && valor > 0 && rotuloCasaCom(rotulo, SINONIMOS_TEMPO)) {
        const conf = classificarConfiancaTempo(rotulo);
        const minutos = unidade === 'unidade' || !unidade ? valor : valor;
        if (
          !tempoPreparoMinutos ||
          prioridadeConfianca(conf) > prioridadeConfianca(tempoPreparoMinutos.confianca)
        ) {
          tempoPreparoMinutos = {
            valor: minutos,
            unidade: 'unidade',
            rotuloEncontrado: rotulo,
            confianca: conf,
            brutoPlanilha: bruto,
          };
        }
      }

      for (const pad of PADROES_REFERENCIA) {
        if (rotuloCasaCom(rotulo, pad.sinonimos)) {
          if (!valoresReferencia.some((v) => v.tipo === pad.tipo)) {
            valoresReferencia.push({
              rotulo,
              valorTexto: valorTxt,
              tipo: pad.tipo,
            });
          }
        }
      }

      if (emSecaoCustosIndiretos && celulas.length >= 1) {
        const nome = primeira.trim();
        if (
          nome &&
          !rotuloCasaCom(nome, SINONIMOS_CUSTO_INDIRETO_TITULO) &&
          !custosIndiretosDetectados.includes(nome)
        ) {
          custosIndiretosDetectados.push(nome);
        }
      }

      if (emSecaoEmbalagens && celulas.length >= 2) {
        const nome = primeira.trim();
        const qtdTxt = textoQuantidadeDaLinhaTabela(celulas);
        const undTxt = (celulas[2] ?? '').trim() || qtdTxt;
        const { valor: qtd } = extrairNumeroEUnidade(qtdTxt);
        const { unidade: und } = extrairNumeroEUnidade(undTxt);
        if (
          nome &&
          qtd != null &&
          qtd > 0 &&
          !linhaPareceAgregacaoResumo(nome) &&
          !rotuloCasaCom(nome, ['embalagens', 'embalagem', 'itens de embalagem'])
        ) {
          embalagensExtras.push({
            nome,
            quantidade: qtd,
            unidade: und ?? 'unidade',
            bruto: qtdTxt,
          });
        }
      }
    }

    // Número isolado: NÃO é rendimento (cenário 4)
  }

  return {
    rendimento,
    tempoPreparoMinutos,
    modoProducao: modoProducaoDeRendimento(rendimento),
    custosIndiretosDetectados,
    maoDeObraDetectada,
    valoresReferencia,
    embalagensExtras,
  };
}

function prioridadeConfianca(c: ConfiancaDeteccao): number {
  switch (c) {
    case 'alta':
      return 3;
    case 'media':
      return 2;
    case 'baixa':
      return 1;
    default:
      return 0;
  }
}

export function rendimentoEfetivoParaCard(
  interpretacao: InterpretacaoEstruturaReceita,
  rendimentoEditado?: number | null,
): { valor: number | null; modo: ModoProducaoInterpretado; precisaConfirmar: boolean } {
  if (rendimentoEditado != null && rendimentoEditado > 0) {
    return {
      valor: rendimentoEditado,
      modo: rendimentoEditado > 1 ? 'lote' : 'unitaria',
      precisaConfirmar: false,
    };
  }
  const r = interpretacao.rendimento;
  if (!r || r.confianca === 'nao-identificado' || r.confianca === 'baixa') {
    return { valor: null, modo: 'indefinido', precisaConfirmar: true };
  }
  if (r.confianca === 'media') {
    return { valor: r.valor, modo: modoProducaoDeRendimento(r), precisaConfirmar: true };
  }
  return {
    valor: r.valor,
    modo: modoProducaoDeRendimento(r),
    precisaConfirmar: false,
  };
}

/** Textos estáticos de escopo da importação de fichas (transparência). */
export const ESCOPO_IMPORTACAO_FICHAS = {
  titulo: 'O que o CustoCerto vai importar',
  introducao:
    'Vamos trazer primeiro os dados de produção da sua planilha. Depois da importação, o CustoCerto vai conduzir você pelas configurações necessárias para completar a formação do preço.',
  naoCopiarCalculados:
    'Valores calculados na sua planilha, como custo total, custo por unidade, margem ou preço sugerido, não serão copiados como resultado final. O CustoCerto fará seus próprios cálculos utilizando os dados importados e as configurações do seu negócio.',
  configurarDepoisTitulo: 'Depois da importação vamos ajudar você a configurar',
  itensConfigurarDepois: [
    'Mão de obra',
    'Custos fixos',
    'Pró-labore',
    'Metas',
    'Canais de venda, quando aplicável',
  ] as const,
};

export type ItemTransparenciaImportacao =
  | { estado: 'ok'; rotulo: string; detalhe?: string }
  | { estado: 'atencao'; rotulo: string; detalhe?: string }
  | { estado: 'referencia'; rotulo: string; detalhe?: string }
  | { estado: 'depois'; rotulo: string; detalhe?: string };

export function montarTransparenciaFicha(input: {
  nomeProduto: string;
  qtdIngredientes: number;
  qtdEmbalagens: number;
  rendimento: number | null;
  modoProducao: ModoProducaoInterpretado;
  tempoMinutos: number | null;
  interpretacao: InterpretacaoEstruturaReceita;
}): {
  tituloInterpretacao: string;
  oQueSeraImportado: ItemTransparenciaImportacao[];
  configuraremosDepois: ItemTransparenciaImportacao[];
  valoresReferencia: ItemTransparenciaImportacao[];
} {
  const oQueSeraImportado: ItemTransparenciaImportacao[] = [
    { estado: 'ok', rotulo: `Produto: ${input.nomeProduto}` },
  ];

  if (input.qtdIngredientes > 0) {
    oQueSeraImportado.push({
      estado: 'ok',
      rotulo: `${input.qtdIngredientes} ingrediente${input.qtdIngredientes === 1 ? '' : 's'}`,
      detalhe:
        input.modoProducao === 'lote'
          ? 'Quantidades utilizadas para produzir o lote completo'
          : undefined,
    });
  }

  if (input.qtdEmbalagens > 0) {
    oQueSeraImportado.push({
      estado: 'ok',
      rotulo: `${input.qtdEmbalagens} embalagem${input.qtdEmbalagens === 1 ? '' : 'ens'}`,
    });
  }

  if (input.rendimento != null && input.rendimento > 0) {
    oQueSeraImportado.push({
      estado: 'ok',
      rotulo: `Rendimento: ${input.rendimento} unidade${input.rendimento === 1 ? '' : 's'}`,
      detalhe:
        input.modoProducao === 'lote'
          ? 'Produção em lote'
          : input.modoProducao === 'unitaria'
            ? 'Produção unitária'
            : undefined,
    });
  } else {
    oQueSeraImportado.push({
      estado: 'atencao',
      rotulo: 'Rendimento não encontrado',
      detalhe:
        'O rendimento informa quantas unidades, porções ou produtos são obtidos com esta receita. Precisamos confirmar antes de concluir.',
    });
  }

  if (input.tempoMinutos != null && input.tempoMinutos > 0) {
    oQueSeraImportado.push({
      estado: 'ok',
      rotulo: `Tempo de preparo: ${input.tempoMinutos} min`,
    });
  } else {
    oQueSeraImportado.push({
      estado: 'atencao',
      rotulo: 'Tempo de preparo não encontrado',
      detalhe: 'Você poderá definir depois (média geral, por categoria ou manualmente).',
    });
  }

  const configuraremosDepois: ItemTransparenciaImportacao[] = [
    { estado: 'depois', rotulo: 'Mão de obra' },
    { estado: 'depois', rotulo: 'Custos fixos / indiretos' },
    { estado: 'depois', rotulo: 'Pró-labore' },
  ];

  if (input.interpretacao.maoDeObraDetectada) {
    configuraremosDepois[0] = {
      estado: 'depois',
      rotulo: 'Mão de obra',
      detalhe:
        'Encontramos informações de mão de obra na planilha. Elas não serão copiadas automaticamente — vamos configurar pelas regras do CustoCerto.',
    };
  }
  if (input.interpretacao.custosIndiretosDetectados.length > 0) {
    configuraremosDepois[1] = {
      estado: 'depois',
      rotulo: 'Custos fixos / indiretos',
      detalhe: `Encontramos: ${input.interpretacao.custosIndiretosDetectados.join(', ')}. Os valores de rateio não serão importados automaticamente.`,
    };
  }

  const valoresReferencia: ItemTransparenciaImportacao[] =
    input.interpretacao.valoresReferencia.map((v) => ({
      estado: 'referencia' as const,
      rotulo: v.rotulo,
      detalhe: v.valorTexto,
    }));

  return {
    tituloInterpretacao: 'Entendi esta receita assim',
    oQueSeraImportado,
    configuraremosDepois,
    valoresReferencia,
  };
}

export { SINONIMOS_RENDIMENTO, SINONIMOS_TEMPO, normalizarTexto };
