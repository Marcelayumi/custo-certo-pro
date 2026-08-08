import { colunaPorCampo } from '@/lib/importacao/mapeamentoColunas';
import { linhaTotalmenteVazia, normalizarTexto, parseNumeroBr } from '@/lib/importacao/texto';
import type {
  AvisoLinhaImportacao,
  LinhaPreVisualizacao,
  MapeamentoColunas,
  StatusLinhaImportacao,
} from '@/lib/importacao/tiposImportacao';
import {
  CAMPOS_PRODUTO,
  parseCategoriaProdutoImportacao,
  parseTipoProdutoImportacao,
  type RegistroProdutoImportacao,
} from '@/lib/importacao/tipos/produtos';

export type ProdutoExistenteParaImportacao = {
  id: string;
  nome: string;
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

export function construirPreVisualizacaoProdutos(input: {
  linhas: Record<string, string>[];
  mapeamento: MapeamentoColunas;
  existentes: ProdutoExistenteParaImportacao[];
}): LinhaPreVisualizacao<RegistroProdutoImportacao>[] {
  const porCampo = colunaPorCampo(input.mapeamento);
  const indiceExistentes = new Map(
    input.existentes.map((e) => [normalizarTexto(e.nome), e]),
  );

  const resultado: LinhaPreVisualizacao<RegistroProdutoImportacao>[] = [];

  input.linhas.forEach((valoresOriginais, indice) => {
    if (linhaTotalmenteVazia(valoresOriginais)) return;

    const avisos: AvisoLinhaImportacao[] = [];
    const ler = (campoId: string): string => {
      const col = porCampo[campoId];
      if (!col) return '';
      return String(valoresOriginais[col] ?? '').trim();
    };

    const nomeBruto = ler(CAMPOS_PRODUTO.nome);
    const categoriaBruto = ler(CAMPOS_PRODUTO.categoria);
    const precoBruto = ler(CAMPOS_PRODUTO.preco);
    const tipoBruto = ler(CAMPOS_PRODUTO.tipo);

    if (!porCampo[CAMPOS_PRODUTO.nome]) {
      avisos.push({ codigo: 'campo-faltando', mensagem: 'Mapeie a coluna do nome do produto.' });
    }
    if (!nomeBruto) {
      avisos.push({ codigo: 'campo-faltando', mensagem: 'Nome do produto é obrigatório.' });
    }

    let precoVenda: number | null = null;
    if (precoBruto) {
      const preco = parseNumeroBr(precoBruto);
      if (preco == null || preco < 0) {
        avisos.push({ codigo: 'valor-invalido', mensagem: 'Preço de venda inválido.' });
      } else {
        precoVenda = preco;
      }
    }

    const categoria = parseCategoriaProdutoImportacao(categoriaBruto);
    const tipo = parseTipoProdutoImportacao(tipoBruto);

    const existente = nomeBruto ? indiceExistentes.get(normalizarTexto(nomeBruto)) : undefined;
    if (existente) {
      avisos.push({
        codigo: 'duplicado',
        mensagem: `Já existe um produto com o nome "${existente.nome}".`,
      });
    }

    const status = piorStatus(avisos);
    const registroValido =
      (status === 'ok' || status === 'duplicado') && nomeBruto
        ? ({
            nome: nomeBruto,
            categoria,
            precoVenda,
            tipo,
          } satisfies RegistroProdutoImportacao)
        : null;

    const statusFinal =
      registroValido && existente
        ? 'duplicado'
        : registroValido
          ? 'ok'
          : status === 'ok'
            ? 'valor-invalido'
            : status;

    resultado.push({
      indice,
      registro: registroValido,
      status: statusFinal,
      avisos: avisos.filter((a) => {
        if (statusFinal === 'duplicado') return a.codigo === 'duplicado';
        if (statusFinal === 'ok') return false;
        return true;
      }),
      duplicadoIdExistente: existente?.id,
      duplicadoNomeExistente: existente?.nome,
      duplicadoVersion: existente?.version,
      decisaoDuplicado: existente ? 'ignorar' : undefined,
      valoresOriginais,
    });
  });

  return resultado;
}

export function linhaProdutoPodeImportar(
  linha: LinhaPreVisualizacao<RegistroProdutoImportacao>,
): boolean {
  if (!linha.registro) return false;
  if (linha.status === 'ok') return true;
  if (linha.status === 'duplicado') {
    return linha.decisaoDuplicado === 'atualizar' || linha.decisaoDuplicado === 'criar-novo';
  }
  return false;
}
