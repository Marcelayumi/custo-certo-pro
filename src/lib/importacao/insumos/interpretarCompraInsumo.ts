/**
 * Interpretação segura de compra na importação de insumos.
 * Não assume zero nem converte silenciosamente valores críticos.
 */

import {
  converterQuantidadeEntreUnidadesCompra,
  dimensaoUnidadeCompra,
  type UnidadeCompra,
} from '@/lib/insumos/compraInsumo';
import { parseQuantidadeFlexivel } from '@/lib/importacao/correcoesInteligentes/numeroPorExtenso';
import { parseNumeroBr } from '@/lib/importacao/texto';
import { parseUnidadeImportacao, rotuloUnidadeCompra } from '@/lib/importacao/tipos/insumos';

export type OpcaoInterpretacaoCompra = {
  id: string;
  rotulo: string;
  quantidade: number;
  unidade: UnidadeCompra;
};

export type InterpretacaoCompraInsumo = {
  /** ok = pode importar; sugestao = confirmar; invalida = corrigir; ambigua = escolher */
  estado: 'ok' | 'sugestao' | 'ambigua' | 'invalida';
  quantidade: number | null;
  unidade: UnidadeCompra | null;
  preco: number | null;
  mensagem: string;
  /** Quando há sugestão forte (ex.: 5000 + kg + uso g → 5 kg). */
  sugestao?: OpcaoInterpretacaoCompra;
  opcoes?: OpcaoInterpretacaoCompra[];
  precoBruto: string;
  quantidadeBruta: string;
  unidadeCompraBruta: string;
  unidadeUsoBruta: string;
};

/** Formas de embalagem/contagem que não são dimensão física. */
const FORMAS_EMBALAGEM: Record<
  string,
  { fator: number; unidadeConteudo: UnidadeCompra; rotulo: string }
> = {
  duzia: { fator: 12, unidadeConteudo: 'unidade', rotulo: 'dúzia' },
  dozen: { fator: 12, unidadeConteudo: 'unidade', rotulo: 'dúzia' },
  cento: { fator: 100, unidadeConteudo: 'unidade', rotulo: 'cento' },
  pacote: { fator: 1, unidadeConteudo: 'unidade', rotulo: 'pacote' },
  caixa: { fator: 1, unidadeConteudo: 'unidade', rotulo: 'caixa' },
  bandeja: { fator: 1, unidadeConteudo: 'unidade', rotulo: 'bandeja' },
  rolo: { fator: 1, unidadeConteudo: 'unidade', rotulo: 'rolo' },
};

export function normalizarChaveFormaEmbalagem(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, '');
}

export function parseFormaEmbalagem(valor: string): (typeof FORMAS_EMBALAGEM)[string] | null {
  const chave = normalizarChaveFormaEmbalagem(valor);
  if (!chave) return null;
  return FORMAS_EMBALAGEM[chave] ?? null;
}

function numeroBonito(n: number): boolean {
  if (!Number.isFinite(n) || n <= 0) return false;
  const arred = Math.round(n * 1000) / 1000;
  return Math.abs(arred - Math.round(arred)) < 1e-6 || Math.abs(arred * 2 - Math.round(arred * 2)) < 1e-6;
}

/** Limiar: qtd na unidade fina equivalente a esta magnitude sugere que o literal na unidade grossa é absurdo. */
const LIMIAR_ABSURDO_EM_UNIDADE_FINA = 100_000;

function baseInterpretacao(input: {
  precoBruto: string;
  quantidadeBruta: string;
  unidadeCompraBruta: string;
  unidadeUsoBruta: string;
}): Omit<InterpretacaoCompraInsumo, 'estado' | 'quantidade' | 'unidade' | 'preco' | 'mensagem' | 'sugestao' | 'opcoes'> {
  return {
    precoBruto: input.precoBruto,
    quantidadeBruta: input.quantidadeBruta,
    unidadeCompraBruta: input.unidadeCompraBruta,
    unidadeUsoBruta: input.unidadeUsoBruta,
  };
}

/**
 * Interpreta preço + quantidade + unidade de compra (+ unidade de uso opcional).
 * Nunca inventa R$ 0,00 nem 5000 kg silenciosamente quando há evidência contraditória.
 */
export function interpretarCompraInsumo(input: {
  precoBruto: string;
  quantidadeBruta: string;
  unidadeCompraBruta: string;
  unidadeUsoBruta?: string;
}): InterpretacaoCompraInsumo {
  const meta = baseInterpretacao({
    precoBruto: input.precoBruto,
    quantidadeBruta: input.quantidadeBruta,
    unidadeCompraBruta: input.unidadeCompraBruta,
    unidadeUsoBruta: input.unidadeUsoBruta ?? '',
  });

  const preco =
    input.precoBruto.trim() === '' ? null : parseNumeroBr(input.precoBruto);
  const quantidade =
    input.quantidadeBruta.trim() === ''
      ? null
      : parseQuantidadeFlexivel(input.quantidadeBruta);

  let mensagemPreco = '';
  if (!input.precoBruto.trim()) {
    mensagemPreco = 'Preço de compra não informado.';
  } else if (preco == null) {
    mensagemPreco = 'Preço de compra não reconhecido.';
  } else if (preco <= 0) {
    mensagemPreco = 'Preço de compra deve ser maior que zero.';
  }

  let mensagemQtd = '';
  if (!input.quantidadeBruta.trim()) {
    mensagemQtd = 'Quantidade comprada não informada.';
  } else if (quantidade == null) {
    mensagemQtd = 'Quantidade comprada não reconhecida.';
  } else if (quantidade <= 0) {
    mensagemQtd = 'Quantidade comprada deve ser maior que zero.';
  }

  const forma = parseFormaEmbalagem(input.unidadeCompraBruta);
  const unidadeCompra = parseUnidadeImportacao(input.unidadeCompraBruta);
  const unidadeUso = input.unidadeUsoBruta?.trim()
    ? parseUnidadeImportacao(input.unidadeUsoBruta)
    : null;

  // --- Formas (dúzia, cento, …) ---
  if (forma && quantidade != null && quantidade > 0) {
    const usoOk =
      !input.unidadeUsoBruta?.trim() ||
      unidadeUso === forma.unidadeConteudo ||
      unidadeUso === 'unidade';

    if (!usoOk && unidadeUso) {
      return {
        ...meta,
        estado: 'ambigua',
        quantidade: null,
        unidade: null,
        preco: preco != null && preco > 0 ? preco : null,
        mensagem:
          mensagemPreco ||
          `Não ficou claro como interpretar "${input.unidadeCompraBruta}" com unidade de uso "${input.unidadeUsoBruta}".`,
        opcoes: [
          {
            id: 'conteudo',
            rotulo: `${quantidade} ${rotuloUnidadeCompra(forma.unidadeConteudo)}`,
            quantidade,
            unidade: forma.unidadeConteudo,
          },
          {
            id: 'fator',
            rotulo: `${quantidade * forma.fator} ${rotuloUnidadeCompra(forma.unidadeConteudo)} (1 ${forma.rotulo} = ${forma.fator})`,
            quantidade: quantidade * forma.fator,
            unidade: forma.unidadeConteudo,
          },
        ],
      };
    }

    // 12 + dúzia + un → 12 un; 1 + dúzia + un → 12 un
    let qtdFinal = quantidade;
    let mensagemForma = '';
    if (quantidade === 1 && forma.fator > 1) {
      qtdFinal = forma.fator;
      mensagemForma = `Interpretamos 1 ${forma.rotulo} como ${forma.fator} ${rotuloUnidadeCompra(forma.unidadeConteudo)}.`;
    } else if (quantidade === forma.fator && forma.fator > 1) {
      qtdFinal = quantidade;
      mensagemForma = `Embalagem com ${quantidade} ${rotuloUnidadeCompra(forma.unidadeConteudo)}.`;
    } else if (forma.fator === 1) {
      // pacote/caixa/rolo sem fator fixo: se uso = un, quantidade é o conteúdo
      qtdFinal = quantidade;
      mensagemForma = `Forma de compra "${forma.rotulo}" com ${quantidade} ${rotuloUnidadeCompra(forma.unidadeConteudo)}.`;
    }

    if (mensagemPreco || mensagemQtd) {
      return {
        ...meta,
        estado: 'invalida',
        quantidade: qtdFinal,
        unidade: forma.unidadeConteudo,
        preco: preco != null && preco > 0 ? preco : null,
        mensagem: [mensagemPreco, mensagemQtd].filter(Boolean).join(' '),
      };
    }

    return {
      ...meta,
      estado: 'ok',
      quantidade: qtdFinal,
      unidade: forma.unidadeConteudo,
      preco: preco!,
      mensagem: mensagemForma || 'Compra interpretada.',
    };
  }

  if (!unidadeCompra && input.unidadeCompraBruta.trim()) {
    return {
      ...meta,
      estado: 'invalida',
      quantidade: quantidade != null && quantidade > 0 ? quantidade : null,
      unidade: null,
      preco: preco != null && preco > 0 ? preco : null,
      mensagem:
        mensagemPreco ||
        `Unidade de compra desconhecida: "${input.unidadeCompraBruta}".`,
    };
  }

  if (!unidadeCompra) {
    return {
      ...meta,
      estado: 'invalida',
      quantidade: quantidade != null && quantidade > 0 ? quantidade : null,
      unidade: null,
      preco: preco != null && preco > 0 ? preco : null,
      mensagem: mensagemPreco || mensagemQtd || 'Informe a unidade de compra.',
    };
  }

  if (mensagemPreco || mensagemQtd) {
    return {
      ...meta,
      estado: 'invalida',
      quantidade: quantidade != null && quantidade > 0 ? quantidade : null,
      unidade: unidadeCompra,
      preco: preco != null && preco > 0 ? preco : null,
      mensagem: [mensagemPreco, mensagemQtd].filter(Boolean).join(' '),
    };
  }

  // quantidade e preço ok; unidade compra ok
  const qtd = quantidade!;
  const undCompra = unidadeCompra;

  // Sem unidade de uso ou mesma unidade → literal
  if (!unidadeUso || unidadeUso === undCompra) {
    return {
      ...meta,
      estado: 'ok',
      quantidade: qtd,
      unidade: undCompra,
      preco: preco!,
      mensagem: 'Compra interpretada.',
    };
  }

  // Dimensões incompatíveis → pedir confirmação
  if (dimensaoUnidadeCompra(undCompra) !== dimensaoUnidadeCompra(unidadeUso)) {
    return {
      ...meta,
      estado: 'ambigua',
      quantidade: null,
      unidade: null,
      preco: preco!,
      mensagem: `Unidade de compra (${rotuloUnidadeCompra(undCompra)}) e unidade de uso (${rotuloUnidadeCompra(unidadeUso)}) são incompatíveis.`,
      opcoes: [
        {
          id: 'compra',
          rotulo: `${qtd} ${rotuloUnidadeCompra(undCompra)}`,
          quantidade: qtd,
          unidade: undCompra,
        },
        {
          id: 'uso',
          rotulo: `${qtd} ${rotuloUnidadeCompra(unidadeUso)}`,
          quantidade: qtd,
          unidade: unidadeUso,
        },
      ],
    };
  }

  // Mesma dimensão, unidades diferentes: 5000 + kg + uso g
  const comoUsoEmCompra = converterQuantidadeEntreUnidadesCompra(qtd, unidadeUso, undCompra);
  const literalEmUso = converterQuantidadeEntreUnidadesCompra(qtd, undCompra, unidadeUso);

  if (
    comoUsoEmCompra != null &&
    numeroBonito(comoUsoEmCompra) &&
    Math.abs(comoUsoEmCompra - qtd) > 1e-9 &&
    literalEmUso != null &&
    literalEmUso >= LIMIAR_ABSURDO_EM_UNIDADE_FINA
  ) {
    const sugestao: OpcaoInterpretacaoCompra = {
      id: 'uso-como-qtd',
      rotulo: `${comoUsoEmCompra} ${rotuloUnidadeCompra(undCompra)} (${qtd} ${rotuloUnidadeCompra(unidadeUso)})`,
      quantidade: comoUsoEmCompra,
      unidade: undCompra,
    };
    return {
      ...meta,
      estado: 'sugestao',
      quantidade: null,
      unidade: null,
      preco: preco!,
      mensagem: `Parece que esta embalagem possui ${sugestao.rotulo}.`,
      sugestao,
      opcoes: [
        sugestao,
        {
          id: 'literal',
          rotulo: `${qtd} ${rotuloUnidadeCompra(undCompra)} (como está na planilha)`,
          quantidade: qtd,
          unidade: undCompra,
        },
        {
          id: 'em-uso',
          rotulo: `${qtd} ${rotuloUnidadeCompra(unidadeUso)}`,
          quantidade: qtd,
          unidade: unidadeUso,
        },
      ],
    };
  }

  // Ambíguo sem absurdo claro (ex.: 10 kg vs possível 10 g)
  if (
    comoUsoEmCompra != null &&
    numeroBonito(comoUsoEmCompra) &&
    Math.abs(comoUsoEmCompra - qtd) > 1e-9 &&
    qtd >= 100
  ) {
    return {
      ...meta,
      estado: 'ambigua',
      quantidade: null,
      unidade: null,
      preco: preco!,
      mensagem: 'Precisamos confirmar a quantidade comprada.',
      opcoes: [
        {
          id: 'uso-como-qtd',
          rotulo: `${comoUsoEmCompra} ${rotuloUnidadeCompra(undCompra)} (${qtd} ${rotuloUnidadeCompra(unidadeUso)})`,
          quantidade: comoUsoEmCompra,
          unidade: undCompra,
        },
        {
          id: 'literal',
          rotulo: `${qtd} ${rotuloUnidadeCompra(undCompra)}`,
          quantidade: qtd,
          unidade: undCompra,
        },
        {
          id: 'em-uso',
          rotulo: `${qtd} ${rotuloUnidadeCompra(unidadeUso)}`,
          quantidade: qtd,
          unidade: unidadeUso,
        },
      ],
    };
  }

  // Caso seguro: 1 kg + uso g, 1000 g + uso g, etc.
  return {
    ...meta,
    estado: 'ok',
    quantidade: qtd,
    unidade: undCompra,
    preco: preco!,
    mensagem: 'Compra interpretada.',
  };
}

export function aplicarOpcaoInterpretacaoCompra(
  interpretacao: InterpretacaoCompraInsumo,
  opcao: OpcaoInterpretacaoCompra,
): InterpretacaoCompraInsumo {
  return {
    ...interpretacao,
    estado: 'ok',
    quantidade: opcao.quantidade,
    unidade: opcao.unidade,
    mensagem: `Confirmado: ${opcao.rotulo}.`,
    sugestao: undefined,
    opcoes: undefined,
  };
}

export function aplicarCorrecaoManualCompra(input: {
  interpretacao: InterpretacaoCompraInsumo;
  preco: number;
  quantidade: number;
  unidade: UnidadeCompra;
}): InterpretacaoCompraInsumo {
  if (!(input.preco > 0) || !(input.quantidade > 0)) {
    return {
      ...input.interpretacao,
      estado: 'invalida',
      preco: input.preco > 0 ? input.preco : null,
      quantidade: input.quantidade > 0 ? input.quantidade : null,
      unidade: input.unidade,
      mensagem: 'Informe preço, quantidade e unidade válidos.',
    };
  }
  return {
    ...input.interpretacao,
    estado: 'ok',
    preco: input.preco,
    quantidade: input.quantidade,
    unidade: input.unidade,
    mensagem: 'Correção manual aplicada.',
    sugestao: undefined,
    opcoes: undefined,
  };
}
