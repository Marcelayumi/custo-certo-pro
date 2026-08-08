import { converterQuantidadeParaUnidadeBase } from '@/lib/insumos/compraInsumo';
import { parseQuantidadeFlexivel } from '@/lib/importacao/correcoesInteligentes/numeroPorExtenso';
import { colunaPorCampo } from '@/lib/importacao/mapeamentoColunas';
import { encontrarNomeSemelhante } from '@/lib/importacao/similaridadeNomes';
import { linhaPareceAgregacaoResumo } from '@/lib/importacao/lote/linhaAgregacaoResumo';
import { linhaTotalmenteVazia, normalizarCabecalho, normalizarTexto } from '@/lib/importacao/texto';
import type {
  AvisoLinhaImportacao,
  LinhaPreVisualizacao,
  MapeamentoColunas,
  StatusLinhaImportacao,
} from '@/lib/importacao/tiposImportacao';
import { CAMPOS_FICHA, type RegistroFichaImportacao } from '@/lib/importacao/tipos/fichas';
import { parseUnidadeImportacao } from '@/lib/importacao/tipos/insumos';
import { logPipelineEtapa } from '@/lib/importacao/lote/homologPipelineAudit';
import {
  registrarDescarteImportacao,
  type DescarteImportacao,
} from '@/lib/importacao/descartesImportacao';

export type ProdutoRefImportacao = {
  id: string;
  nome: string;
};

export type InsumoRefImportacao = {
  id: string;
  nome: string;
  unidade_base?: string;
};

export type ResultadoPreVisualizacaoFichas = {
  linhas: LinhaPreVisualizacao<RegistroFichaImportacao>[];
  /** Toda eliminação/descarte rastreado — nunca silencioso. */
  descartes: DescarteImportacao[];
};

/** Cabeçalho de quantidade de compra — não usar como fallback da receita. */
function cabecalhoPareceQuantidadeCompra(cabecalho: string): boolean {
  const n = normalizarCabecalho(cabecalho);
  if (!n) return false;
  return (
    n.includes('embalag') ||
    n.includes('comprad') ||
    n.includes('compra') ||
    n.includes('pacote')
  );
}

function cabecalhoPareceCampoFinanceiroLocal(cabecalho: string): boolean {
  const n = normalizarCabecalho(cabecalho);
  if (!n) return false;
  return (
    n.includes('custo') ||
    n.includes('valor') ||
    n.includes('preco') ||
    n.includes('preço') ||
    n.includes('subtotal') ||
    n.includes('r$') ||
    n === 'total' ||
    n.startsWith('total ')
  );
}

function cabecalhoPareceQuantidadeReceita(cabecalho: string): boolean {
  const n = normalizarCabecalho(cabecalho);
  if (!n || cabecalhoPareceQuantidadeCompra(cabecalho)) return false;
  if (cabecalhoPareceCampoFinanceiroLocal(cabecalho)) return false;
  return (
    n.includes('quantidade') ||
    n.includes('qtd') ||
    n.includes('qtde') ||
    n.includes('peso') ||
    n.includes('volume') ||
    n === 'medida'
  );
}

/**
 * Lê quantidade mapeada; se vazia (ex.: mapeamento unificado em "Quantidade Utilizada"
 * e a aba só tem "Quantidade"), busca outro sinônimo de receita na própria linha.
 */
export function lerQuantidadeReceitaDaLinha(
  valoresOriginais: Record<string, string>,
  mapeamento: MapeamentoColunas,
): string {
  const porCampo = colunaPorCampo(mapeamento);
  const col = porCampo[CAMPOS_FICHA.quantidade];
  if (col) {
    const direto = String(valoresOriginais[col] ?? '').trim();
    if (direto) return direto;
  }
  const candidatos: Array<{ cab: string; valor: string; score: number }> = [];
  for (const [cab, val] of Object.entries(valoresOriginais)) {
    if (cab.startsWith('__')) continue;
    if (!cabecalhoPareceQuantidadeReceita(cab)) continue;
    const valor = String(val ?? '').trim();
    if (!valor) continue;
    const n = normalizarCabecalho(cab);
    const score =
      (n.includes('utilizada') || n.includes('usada') || n.includes('receita') ? 100 : 0) +
      n.length;
    candidatos.push({ cab, valor, score });
  }
  candidatos.sort((a, b) => b.score - a.score);
  return candidatos[0]?.valor ?? '';
}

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
    case 'insumo-nao-encontrado':
      return 4;
    case 'produto-nao-encontrado':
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

export function construirPreVisualizacaoFichas(input: {
  linhas: Record<string, string>[];
  mapeamento: MapeamentoColunas;
  produtos: ProdutoRefImportacao[];
  insumos: InsumoRefImportacao[];
  /** Quando a coluna Produto não existe (lote por aba/arquivo), usa este nome. */
  nomeProdutoPadrao?: string;
  /** No lote agrupado por produto, nunca preenche produto a partir de aba/arquivo. */
  semFallbackNomeProduto?: boolean;
  nomeAba?: string;
}): ResultadoPreVisualizacaoFichas {
  const porCampo = colunaPorCampo(input.mapeamento);
  const produtosPorNome = new Map(input.produtos.map((p) => [normalizarTexto(p.nome), p]));
  const insumosPorNome = new Map(
    input.insumos.map((i) => [normalizarTexto(i.nome), i]),
  );

  const resultado: LinhaPreVisualizacao<RegistroFichaImportacao>[] = [];
  const descartes: DescarteImportacao[] = [];

  input.linhas.forEach((valoresOriginais, indice) => {
    const numeroLinha = indice + 2;

    if (linhaTotalmenteVazia(valoresOriginais)) {
      descartes.push(
        registrarDescarteImportacao({
          etapa: 'previsualizacao-fichas',
          motivoTecnico: 'linha-vazia',
          numeroLinha,
          nomeAba: input.nomeAba,
          linhaPreservada: false,
        }),
      );
      return;
    }

    const ler = (campoId: string): string => {
      const col = porCampo[campoId];
      if (!col) return '';
      return String(valoresOriginais[col] ?? '').trim();
    };

    const produtoBruto =
      ler(CAMPOS_FICHA.produto) ||
      (input.semFallbackNomeProduto ? '' : (input.nomeProdutoPadrao ?? '').trim());
    const ingredienteBruto = ler(CAMPOS_FICHA.ingrediente);
    const qtdBruto = lerQuantidadeReceitaDaLinha(valoresOriginais, input.mapeamento);
    const unidadeBruto = ler(CAMPOS_FICHA.unidade);

    // Subtotais / totais / resumos — registrados, não preservados como item
    if (
      linhaPareceAgregacaoResumo(ingredienteBruto) ||
      linhaPareceAgregacaoResumo(produtoBruto)
    ) {
      descartes.push(
        registrarDescarteImportacao({
          etapa: 'previsualizacao-fichas',
          motivoTecnico: 'agregacao-resumo',
          numeroLinha,
          nomeAba: input.nomeAba,
          nomeProduto: produtoBruto || input.nomeProdutoPadrao,
          linhaPreservada: false,
        }),
      );
      return;
    }

    // Sem produto e sem ingrediente → pendência visível
    if (!produtoBruto && !ingredienteBruto) {
      const descarte = registrarDescarteImportacao({
        etapa: 'previsualizacao-fichas',
        motivoTecnico: 'sem-produto-e-sem-ingrediente',
        numeroLinha,
        nomeAba: input.nomeAba,
        linhaPreservada: true,
      });
      descartes.push(descarte);
      resultado.push({
        indice,
        registro: null,
        status: 'campo-faltando',
        avisos: [{ codigo: 'campo-faltando', mensagem: descarte.mensagemAmigavel }],
        valoresOriginais,
      });
      return;
    }

    // Sem produto, com ingrediente → órfã estrutural + descarte rastreado
    if (!produtoBruto) {
      const descarte = registrarDescarteImportacao({
        etapa: 'previsualizacao-fichas',
        motivoTecnico: 'produto-nao-identificado',
        numeroLinha,
        nomeAba: input.nomeAba,
        linhaPreservada: true,
      });
      descartes.push(descarte);
      resultado.push({
        indice,
        registro: null,
        status: 'campo-faltando',
        avisos: [{ codigo: 'campo-faltando', mensagem: descarte.mensagemAmigavel }],
        valoresOriginais,
      });
      return;
    }

    // Sem ingrediente → PRESERVA linha com pendência (antes: return silencioso)
    if (!ingredienteBruto) {
      const descarte = registrarDescarteImportacao({
        etapa: 'previsualizacao-fichas',
        motivoTecnico: 'ingrediente-nao-identificado',
        numeroLinha,
        nomeAba: input.nomeAba,
        nomeProduto: produtoBruto,
        linhaPreservada: true,
      });
      descartes.push(descarte);
      resultado.push({
        indice,
        registro: {
          nomeProduto: produtoBruto,
          nomeInsumo: '',
          quantidade: 0,
          unidade: 'g',
          papelItem: 'ingrediente',
        },
        status: 'campo-faltando',
        avisos: [{ codigo: 'campo-faltando', mensagem: descarte.mensagemAmigavel }],
        valoresOriginais,
      });
      return;
    }

    // Avisos estruturais (dados da planilha) vs ausência no cadastro
    const avisosEstruturais: AvisoLinhaImportacao[] = [];
    const avisosAusencia: AvisoLinhaImportacao[] = [];

    const produtoMapeado = Boolean(porCampo[CAMPOS_FICHA.produto]);
    const temFallbackProduto =
      Boolean(input.nomeProdutoPadrao?.trim()) && !input.semFallbackNomeProduto;

    if (!produtoMapeado && !temFallbackProduto && !input.semFallbackNomeProduto) {
      avisosEstruturais.push({
        codigo: 'campo-faltando',
        mensagem: 'Mapeie a coluna do produto.',
      });
    }
    if (input.semFallbackNomeProduto && !produtoMapeado) {
      avisosEstruturais.push({
        codigo: 'campo-faltando',
        mensagem: 'Mapeie a coluna do produto.',
      });
    }
    if (!porCampo[CAMPOS_FICHA.ingrediente]) {
      avisosEstruturais.push({
        codigo: 'campo-faltando',
        mensagem: 'Mapeie a coluna do ingrediente.',
      });
    }
    if (!porCampo[CAMPOS_FICHA.quantidade]) {
      avisosEstruturais.push({
        codigo: 'campo-faltando',
        mensagem: 'Mapeie a coluna da quantidade.',
      });
    }
    if (!porCampo[CAMPOS_FICHA.unidade]) {
      avisosEstruturais.push({
        codigo: 'campo-faltando',
        mensagem: 'Mapeie a coluna da unidade.',
      });
    }

    const quantidade = parseQuantidadeFlexivel(qtdBruto);
    if (qtdBruto && quantidade == null) {
      avisosEstruturais.push({ codigo: 'valor-invalido', mensagem: 'Quantidade inválida.' });
    } else if (quantidade == null || quantidade <= 0) {
      avisosEstruturais.push({
        codigo: 'valor-invalido',
        mensagem: 'Quantidade deve ser maior que zero.',
      });
      descartes.push(
        registrarDescarteImportacao({
          etapa: 'previsualizacao-fichas',
          motivoTecnico: 'quantidade-ausente',
          numeroLinha,
          nomeAba: input.nomeAba,
          nomeProduto: produtoBruto,
          linhaPreservada: true,
        }),
      );
    }

    const unidade = parseUnidadeImportacao(unidadeBruto);
    if (unidadeBruto && !unidade) {
      avisosEstruturais.push({
        codigo: 'unidade-desconhecida',
        mensagem: `Unidade desconhecida: "${unidadeBruto}". Use g, kg, ml, L ou un.`,
      });
    } else if (!unidade) {
      avisosEstruturais.push({ codigo: 'campo-faltando', mensagem: 'Informe a unidade.' });
      descartes.push(
        registrarDescarteImportacao({
          etapa: 'previsualizacao-fichas',
          motivoTecnico: 'unidade-ausente',
          numeroLinha,
          nomeAba: input.nomeAba,
          nomeProduto: produtoBruto,
          linhaPreservada: true,
        }),
      );
    }

    const produtoExistente = produtosPorNome.get(normalizarTexto(produtoBruto));
    const produtoSemelhante = !produtoExistente
      ? encontrarNomeSemelhante(produtoBruto, input.produtos)
      : undefined;
    const insumoExistente = insumosPorNome.get(normalizarTexto(ingredienteBruto));

    if (!produtoExistente) {
      if (produtoSemelhante) {
        avisosAusencia.push({
          codigo: 'produto-nao-encontrado',
          mensagem: `Produto semelhante encontrado: "${produtoSemelhante.nome}". Confirme vincular ou criar novo.`,
        });
      } else {
        avisosAusencia.push({
          codigo: 'produto-nao-encontrado',
          mensagem: `Produto "${produtoBruto}" ainda não está cadastrado.`,
        });
      }
    }
    if (!insumoExistente) {
      const ehEmbalagem =
        String(valoresOriginais.__secaoFicha ?? '').toLowerCase() === 'embalagens' ||
        String(valoresOriginais.__secaoFicha ?? '').toLowerCase() === 'embalagem';
      avisosAusencia.push({
        codigo: 'insumo-nao-encontrado',
        mensagem: ehEmbalagem
          ? `Embalagem "${ingredienteBruto}" não cadastrada.`
          : `Ingrediente "${ingredienteBruto}" não encontrado.`,
      });
    }

    const avisos = [...avisosEstruturais, ...avisosAusencia];

    // Sempre monta registro quando há identidade (produto + ingrediente).
    const secao = String(valoresOriginais.__secaoFicha ?? '').toLowerCase();
    const papelItem: 'ingrediente' | 'embalagem' =
      secao === 'embalagens' || secao === 'embalagem' ? 'embalagem' : 'ingrediente';

    const registro: RegistroFichaImportacao = {
      nomeProduto: produtoBruto,
      nomeInsumo: ingredienteBruto,
      quantidade: quantidade != null && quantidade > 0 ? quantidade : 0,
      unidade: unidade ?? 'g',
      papelItem,
    };

    const dadosPlanilhaCompletos =
      quantidade != null && quantidade > 0 && !!unidade;

    let statusFinal: StatusLinhaImportacao;
    if (avisosEstruturais.length > 0 || !dadosPlanilhaCompletos) {
      statusFinal = piorStatus(avisosEstruturais.length ? avisosEstruturais : avisos);
    } else if (avisosAusencia.length === 0) {
      statusFinal = 'ok';
    } else if (!produtoExistente) {
      statusFinal = 'produto-nao-encontrado';
    } else {
      statusFinal = 'insumo-nao-encontrado';
    }

    resultado.push({
      indice,
      registro,
      status: statusFinal,
      avisos,
      produtoAusenteNome: !produtoExistente ? produtoBruto : undefined,
      decisaoProdutoAusente:
        !produtoExistente
          ? produtoSemelhante
            ? undefined
            : 'criar'
          : undefined,
      insumoAusenteNome: !insumoExistente ? ingredienteBruto : undefined,
      decisaoInsumoAusente: !insumoExistente ? 'criar' : undefined,
      insumoSelecionadoId: insumoExistente?.id,
      duplicadoIdExistente: produtoExistente?.id ?? produtoSemelhante?.id,
      duplicadoNomeExistente: produtoExistente?.nome ?? produtoSemelhante?.nome,
      valoresOriginais,
    });
  });

  if (descartes.length > 0) {
    logPipelineEtapa('após validação/normalização de linhas (construirPreVisualizacaoFichas)', {
      qtd: resultado.length,
      nomes: input.nomeProdutoPadrao ? [input.nomeProdutoPadrao] : [],
      descartes: descartes.map((d) => ({
        nome: d.nomeProduto || d.nomeAba || `linha ${d.numeroLinha ?? '?'}`,
        regra: d.motivoTecnico,
        motivo: d.mensagemAmigavel,
      })),
      extra: {
        qtdLinhasEntrada: input.linhas.length,
        qtdLinhasSaida: resultado.length,
        qtdDescartes: descartes.length,
        qtdPreservados: descartes.filter((d) => d.linhaPreservada).length,
      },
    });
  }

  return { linhas: resultado, descartes };
}

export function quantidadeFichaEmUnidadeBase(registro: RegistroFichaImportacao): number {
  return converterQuantidadeParaUnidadeBase(registro.quantidade, registro.unidade).valor;
}

function linhaFichaDadosPlanilhaOk(
  linha: LinhaPreVisualizacao<RegistroFichaImportacao>,
): boolean {
  if (!linha.registro || linha.registro.quantidade <= 0) return false;
  if (
    linha.status === 'campo-faltando' ||
    linha.status === 'valor-invalido' ||
    linha.status === 'unidade-desconhecida'
  ) {
    return false;
  }
  return true;
}

/**
 * Pronto para a importação definitiva (montar fichas).
 * Exige cadastros já resolvidos — decisões "criar" sozinhas NÃO bastam.
 */
export function linhaFichaPodeImportar(
  linha: LinhaPreVisualizacao<RegistroFichaImportacao>,
): boolean {
  if (!linhaFichaDadosPlanilhaOk(linha)) return false;
  if (linha.decisaoInsumoAusente === 'ignorar' || linha.decisaoProdutoAusente === 'ignorar') {
    return false;
  }
  if (linha.produtoAusenteNome) return false;
  // Base para Produção referenciada — não exige insumo do catálogo
  if (linha.registro?.papelItem === 'preparo') {
    return linha.status === 'ok' || linha.registro.quantidade > 0;
  }
  if (linha.insumoAusenteNome && !linha.insumoSelecionadoId) return false;
  return linha.status === 'ok';
}

/** Planilha ok, mas ainda falta criar/vincular produto ou ingrediente. */
export function linhaFichaAguardandoCriacao(
  linha: LinhaPreVisualizacao<RegistroFichaImportacao>,
): boolean {
  if (!linhaFichaDadosPlanilhaOk(linha)) return false;
  if (linha.decisaoInsumoAusente === 'ignorar' || linha.decisaoProdutoAusente === 'ignorar') {
    return false;
  }
  return (
    linha.status === 'produto-nao-encontrado' ||
    linha.status === 'insumo-nao-encontrado' ||
    !!linha.produtoAusenteNome ||
    (!!linha.insumoAusenteNome && !linha.insumoSelecionadoId)
  );
}

/**
 * Decisões tomadas e planilha completa — pode rodar "Preparar importação".
 */
export function linhaFichaPodePreparar(
  linha: LinhaPreVisualizacao<RegistroFichaImportacao>,
): boolean {
  if (!linhaFichaAguardandoCriacao(linha)) return false;

  if (
    linha.produtoAusenteNome &&
    linha.duplicadoNomeExistente &&
    !linha.decisaoProdutoAusente
  ) {
    return false;
  }

  const produtoOk =
    !linha.produtoAusenteNome ||
    linha.decisaoProdutoAusente === 'criar' ||
    (linha.decisaoProdutoAusente === 'selecionar' && !!linha.duplicadoIdExistente);

  // Ingrediente novo exige cadastro com dados de COMPRA (modal) ou vínculo —
  // decisão "criar" sozinha NÃO permite preparar (evita preço/qtd fictícios).
  const insumoOk =
    !linha.insumoAusenteNome ||
    (linha.decisaoInsumoAusente === 'selecionar' && !!linha.insumoSelecionadoId);

  return produtoOk && insumoOk;
}

/** Nomes para a UI — nunca "—" se o sistema conhece produto/ingrediente. */
export function identidadeLinhaFicha(linha: LinhaPreVisualizacao<RegistroFichaImportacao>): {
  nomeProduto: string;
  nomeInsumo: string;
} {
  return {
    nomeProduto:
      linha.registro?.nomeProduto ||
      linha.produtoAusenteNome ||
      linha.duplicadoNomeExistente ||
      '',
    nomeInsumo: linha.registro?.nomeInsumo || linha.insumoAusenteNome || '',
  };
}
