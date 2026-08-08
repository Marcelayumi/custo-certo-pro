import {
  dimensaoUnidadeCompra,
  montarPayloadQuantidadeCompra,
} from '@/lib/insumos/compraInsumo';
import { classificarTipoInsumoImportacao } from '@/lib/importacao/insumos/classificarTipoInsumoImportacao';
import {
  interpretarCompraInsumo,
  type InterpretacaoCompraInsumo,
} from '@/lib/importacao/insumos/interpretarCompraInsumo';
import { colunaPorCampo } from '@/lib/importacao/mapeamentoColunas';
import { linhaTotalmenteVazia, normalizarTexto } from '@/lib/importacao/texto';
import type {
  AvisoLinhaImportacao,
  LinhaPreVisualizacao,
  MapeamentoColunas,
  StatusLinhaImportacao,
} from '@/lib/importacao/tiposImportacao';
import {
  CAMPOS_INSUMO,
  type RegistroInsumoImportacao,
} from '@/lib/importacao/tipos/insumos';

export type InsumoExistenteParaImportacao = {
  id: string;
  nome: string;
  categoria: 'ingrediente' | 'embalagem';
  version?: number | null;
};

function prioridadeStatus(status: StatusLinhaImportacao): number {
  switch (status) {
    case 'vazia':
      return 0;
    case 'campo-faltando':
      return 1;
    case 'valor-invalido':
      return 2;
    case 'unidade-desconhecida':
      return 3;
    case 'duplicado':
      return 4;
    case 'ok':
      return 5;
    default:
      return 99;
  }
}

function piorStatus(avisos: AvisoLinhaImportacao[]): StatusLinhaImportacao {
  if (avisos.length === 0) return 'ok';
  return avisos.reduce(
    (acc, a) => (prioridadeStatus(a.codigo) < prioridadeStatus(acc) ? a.codigo : acc),
    'ok' as StatusLinhaImportacao,
  );
}

function statusDaInterpretacao(
  interp: InterpretacaoCompraInsumo,
): StatusLinhaImportacao | null {
  if (interp.estado === 'ok') return null;
  if (
    interp.unidade == null &&
    interp.unidadeCompraBruta.trim() &&
    !interp.mensagem.toLowerCase().includes('preço')
  ) {
    return 'unidade-desconhecida';
  }
  return 'valor-invalido';
}

/**
 * Valida e monta pré-visualização das linhas mapeadas.
 * Não salva dados.
 *
 * Regra: campos de custo não são zerados/reinterpretados silenciosamente.
 */
export function construirPreVisualizacaoInsumos(input: {
  linhas: Record<string, string>[];
  mapeamento: MapeamentoColunas;
  existentes: InsumoExistenteParaImportacao[];
  /** Região estrutural (quando materializado a partir de catálogo classificado). */
  tipoRegiao?: 'ingredientes' | 'embalagens' | 'misto' | 'ambiguo' | null;
  palavrasEmbalagem?: string[];
}): LinhaPreVisualizacao<RegistroInsumoImportacao>[] {
  const porCampo = colunaPorCampo(input.mapeamento);
  const cabecalhoNome = porCampo[CAMPOS_INSUMO.nome];
  const cabecalhos = Object.keys(input.mapeamento);
  const indiceExistentes = new Map(
    input.existentes.map((e) => [normalizarTexto(e.nome), e]),
  );

  const resultado: LinhaPreVisualizacao<RegistroInsumoImportacao>[] = [];

  input.linhas.forEach((valoresOriginais, indice) => {
    if (linhaTotalmenteVazia(valoresOriginais)) {
      return;
    }

    const avisos: AvisoLinhaImportacao[] = [];
    const ler = (campoId: string): string => {
      const col = porCampo[campoId];
      if (!col) return '';
      return String(valoresOriginais[col] ?? '').trim();
    };

    const nomeBruto = ler(CAMPOS_INSUMO.nome);
    const precoBruto = ler(CAMPOS_INSUMO.preco);
    const qtdBruto = ler(CAMPOS_INSUMO.quantidade);
    const unidadeBruto = ler(CAMPOS_INSUMO.unidade);
    const unidadeUsoBruto = ler(CAMPOS_INSUMO.unidade_uso);
    const categoriaBruto = ler(CAMPOS_INSUMO.categoria);

    if (!nomeBruto) {
      return;
    }

    if (!porCampo[CAMPOS_INSUMO.nome]) {
      avisos.push({ codigo: 'campo-faltando', mensagem: 'Mapeie a coluna do nome.' });
    }
    if (!porCampo[CAMPOS_INSUMO.preco]) {
      avisos.push({
        codigo: 'campo-faltando',
        mensagem: 'Mapeie a coluna do preço de compra (não use custo unitário calculado).',
      });
    }
    if (!porCampo[CAMPOS_INSUMO.quantidade]) {
      avisos.push({ codigo: 'campo-faltando', mensagem: 'Mapeie a coluna da quantidade.' });
    }
    if (!porCampo[CAMPOS_INSUMO.unidade]) {
      avisos.push({ codigo: 'campo-faltando', mensagem: 'Mapeie a coluna da unidade de compra.' });
    }

    const interpretacao = interpretarCompraInsumo({
      precoBruto,
      quantidadeBruta: qtdBruto,
      unidadeCompraBruta: unidadeBruto,
      unidadeUsoBruta: unidadeUsoBruto,
    });

    const statusInterp = statusDaInterpretacao(interpretacao);
    if (statusInterp) {
      avisos.push({
        codigo: statusInterp,
        mensagem: interpretacao.mensagem,
      });
    }

    const classif = classificarTipoInsumoImportacao({
      nome: nomeBruto,
      categoriaBruta: categoriaBruto,
      tipoRegiao: input.tipoRegiao,
      cabecalhoNome,
      cabecalhos,
      palavrasEmbalagem: input.palavrasEmbalagem,
    });
    const categoria = classif.categoria;
    if (classif.ambigua) {
      avisos.push({
        codigo: 'campo-faltando',
        mensagem:
          classif.mensagem ||
          'Confirme se este item é ingrediente ou embalagem.',
      });
    }

    let unidadeRegistro = interpretacao.unidade;
    if (
      categoria === 'embalagem' &&
      unidadeRegistro &&
      dimensaoUnidadeCompra(unidadeRegistro) !== 'comprimento'
    ) {
      unidadeRegistro = 'unidade';
    }

    const existente = indiceExistentes.get(normalizarTexto(nomeBruto));

    if (existente) {
      avisos.push({
        codigo: 'duplicado',
        mensagem: `Já existe um cadastro com o nome "${existente.nome}".`,
      });
    }

    const dadosCompletos =
      interpretacao.estado === 'ok' &&
      interpretacao.preco != null &&
      interpretacao.preco > 0 &&
      interpretacao.quantidade != null &&
      interpretacao.quantidade > 0 &&
      !!unidadeRegistro &&
      !classif.ambigua;

    const registro: RegistroInsumoImportacao = {
      nome: nomeBruto,
      preco: interpretacao.preco != null && interpretacao.preco > 0 ? interpretacao.preco : 0,
      quantidade:
        interpretacao.quantidade != null && interpretacao.quantidade > 0
          ? interpretacao.quantidade
          : 0,
      unidade: unidadeRegistro ?? 'g',
      categoria,
      categoriaAmbigua: classif.ambigua,
      precoBruto,
      quantidadeBruta: qtdBruto,
      unidadeCompraBruta: unidadeBruto,
      unidadeUsoBruta: unidadeUsoBruto,
      interpretacao,
    };

    const status = piorStatus(avisos);
    const statusFinal =
      dadosCompletos && existente
        ? 'duplicado'
        : dadosCompletos && avisos.every((a) => a.codigo === 'duplicado')
          ? 'ok'
          : dadosCompletos && avisos.length === 0
            ? 'ok'
            : status === 'ok' && !dadosCompletos
              ? 'valor-invalido'
              : status;

    resultado.push({
      indice,
      registro,
      status: statusFinal,
      avisos: avisos.filter((a) => {
        if (statusFinal === 'duplicado') return a.codigo === 'duplicado';
        if (statusFinal === 'ok') return false;
        return true;
      }),
      duplicadoIdExistente: existente?.id,
      duplicadoNomeExistente: existente?.nome,
      duplicadoVersion: existente?.version,
      decisaoDuplicado: existente ? 'atualizar' : undefined,
      valoresOriginais,
    });
  });

  return resultado;
}

/** Revalida uma linha após correção manual / confirmação na revisão. */
export function aplicarRegistroCorrigidoInsumo(
  linha: LinhaPreVisualizacao<RegistroInsumoImportacao>,
  patch: {
    preco: number;
    quantidade: number;
    unidade: RegistroInsumoImportacao['unidade'];
    interpretacao?: InterpretacaoCompraInsumo;
  },
): LinhaPreVisualizacao<RegistroInsumoImportacao> {
  if (!linha.registro) return linha;
  const registro: RegistroInsumoImportacao = {
    ...linha.registro,
    preco: patch.preco,
    quantidade: patch.quantidade,
    unidade: patch.unidade,
    interpretacao: patch.interpretacao
      ? { ...patch.interpretacao, estado: 'ok', preco: patch.preco, quantidade: patch.quantidade, unidade: patch.unidade }
      : {
          ...(linha.registro.interpretacao ??
            interpretarCompraInsumo({
              precoBruto: String(patch.preco),
              quantidadeBruta: String(patch.quantidade),
              unidadeCompraBruta: patch.unidade,
            })),
          estado: 'ok',
          preco: patch.preco,
          quantidade: patch.quantidade,
          unidade: patch.unidade,
          mensagem: 'Correção aplicada.',
          sugestao: undefined,
          opcoes: undefined,
        },
  };

  const ok = registro.preco > 0 && registro.quantidade > 0 && !!registro.unidade;
  const eraDuplicado = !!linha.duplicadoIdExistente;

  return {
    ...linha,
    registro,
    status: ok ? (eraDuplicado ? 'duplicado' : 'ok') : 'valor-invalido',
    avisos: ok
      ? eraDuplicado
        ? [
            {
              codigo: 'duplicado',
              mensagem: `Já existe um cadastro com o nome "${linha.duplicadoNomeExistente}".`,
            },
          ]
        : []
      : [{ codigo: 'valor-invalido', mensagem: 'Ainda há dados de compra pendentes.' }],
    preparadoNaImportacao: false,
  };
}

import { avaliarProntidaoInsumoImportacao } from '@/lib/importacao/insumos/avaliarProntidaoInsumoImportacao';

export function linhaPodeImportar(
  linha: LinhaPreVisualizacao<RegistroInsumoImportacao>,
): boolean {
  const av = avaliarProntidaoInsumoImportacao(linha);
  // Importação definitiva: já preparado, ou (legado) ainda preparável excluindo "só ignorar".
  if (av.jaPreparada && linha.status === 'ok') return true;
  if (!av.pronto) return false;
  return av.acao === 'criar' || av.acao === 'criar-novo' || av.acao === 'reutilizar';
}

/** Mesma regra do preparador — fonte única via avaliarProntidaoInsumoImportacao. */
export function linhaInsumoPodePreparar(
  linha: LinhaPreVisualizacao<RegistroInsumoImportacao>,
): boolean {
  return avaliarProntidaoInsumoImportacao(linha).pronto;
}

export function linhaInsumoPodeImportarAposPreparar(
  linha: LinhaPreVisualizacao<RegistroInsumoImportacao>,
): boolean {
  if (!linha.registro) return false;
  return linha.status === 'ok' && !!linha.preparadoNaImportacao;
}

export function paraInsumoInput(registro: RegistroInsumoImportacao) {
  const qtd = montarPayloadQuantidadeCompra({
    quantidadeEmbalagem: registro.quantidade,
    unidadeCompra: registro.unidade,
    categoria: registro.categoria,
  });

  return {
    nome: registro.nome,
    custo_embalagem: registro.preco,
    quantidade_embalagem: qtd.quantidade_embalagem,
    unidade_base: qtd.unidade_base,
    categoria: registro.categoria,
  };
}

/**
 * Contagem alinhada ao preparador:
 * "prontas" = itens que Preparar importação consegue processar agora.
 */
export function contarPendenciasCompraInsumos(
  linhas: LinhaPreVisualizacao<RegistroInsumoImportacao>[],
): { prontas: number; pendentes: number } {
  let prontas = 0;
  let pendentes = 0;
  for (const l of linhas) {
    if (!l.registro) continue;
    const av = avaliarProntidaoInsumoImportacao(l);
    if (av.jaPreparada) {
      prontas += 1;
      continue;
    }
    if (av.pronto) {
      prontas += 1;
    } else {
      pendentes += 1;
    }
  }
  return { prontas, pendentes };
}
