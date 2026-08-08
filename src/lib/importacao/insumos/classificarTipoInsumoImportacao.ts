/**
 * Classificação ingrediente vs embalagem na importação.
 * Hierarquia: estrutura da região/cabeçalhos ≫ categoria explícita de tipo ≫ palavras (auxiliar).
 * Palavras no nome NUNCA sobrescrevem classificação estrutural de alta confiança.
 */

import { normalizarCabecalho, normalizarTexto } from '@/lib/importacao/texto';

export type TipoInsumoClassificado = 'ingrediente' | 'embalagem';

export type ResultadoClassificacaoInsumo = {
  categoria: TipoInsumoClassificado;
  /** estrutura = região/cabeçalhos; explicita = coluna tipo; auxiliar = palavra; padrao = fallback */
  origem: 'estrutura' | 'explicita' | 'auxiliar' | 'padrao';
  ambigua: boolean;
  mensagem?: string;
};

/** Valores que indicam TIPO (não categoria de negócio como "Recheios e Caldas"). */
export function parseTipoInsumoExplicito(
  valor: string,
): TipoInsumoClassificado | null {
  const n = valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!n) return null;
  // Exige rótulo de tipo, não substring acidental em outros textos
  if (
    n === 'embalagem' ||
    n === 'embalagens' ||
    n === 'packing' ||
    n.startsWith('embalagem ') ||
    n === 'item de embalagem'
  ) {
    return 'embalagem';
  }
  if (
    n === 'ingrediente' ||
    n === 'ingredientes' ||
    n === 'insumo' ||
    n === 'insumos' ||
    n === 'materia prima' ||
    n === 'matéria-prima' ||
    n.startsWith('ingrediente ')
  ) {
    return 'ingrediente';
  }
  return null;
}

function cabecalhoIndicaIngredientes(cab: string): boolean {
  const n = normalizarCabecalho(cab);
  if (!n) return false;
  if (n.includes('item de embal') || n.includes('itens de embal')) return false;
  return (
    n === 'ingrediente' ||
    n === 'ingredientes' ||
    n.startsWith('ingrediente ') ||
    n.includes('nome do ingrediente') ||
    n.includes('lista de ingrediente')
  );
}

function cabecalhoIndicaEmbalagens(cab: string): boolean {
  const n = normalizarCabecalho(cab);
  if (!n) return false;
  return (
    n.includes('item de embal') ||
    n.includes('itens de embal') ||
    n === 'embalagem' ||
    n === 'embalagens' ||
    n.includes('nome da embalagem') ||
    n.includes('lista de embalagem') ||
    (n.includes('qtd por pacote') || n.includes('quantidade por pacote')) ||
    n.includes('preco do pacote') ||
    n.includes('preço do pacote')
  );
}

function inferirTipoPorCabecalhos(
  cabecalhoNome: string | null | undefined,
  cabecalhos: string[] | undefined,
): TipoInsumoClassificado | null {
  if (cabecalhoNome) {
    if (cabecalhoIndicaEmbalagens(cabecalhoNome)) return 'embalagem';
    if (cabecalhoIndicaIngredientes(cabecalhoNome)) return 'ingrediente';
  }
  const lista = cabecalhos ?? [];
  const temEmb = lista.some(cabecalhoIndicaEmbalagens);
  const temIng = lista.some(cabecalhoIndicaIngredientes);
  if (temEmb && !temIng) return 'embalagem';
  if (temIng && !temEmb) return 'ingrediente';
  return null;
}

/** Sinais fracos no nome — nunca definitivos. */
export function nomeTemSinalEmbalagem(nome: string, palavrasExtra: string[] = []): boolean {
  const n = normalizarTexto(nome);
  if (!n) return false;
  const sinais = [
    'forminha',
    'caixa',
    'saco',
    'sacola',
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
    'filme',
    'aluminio',
    'fita',
    'celofane',
    'kraft',
    'embalagem',
    'embalagens',
    ...palavrasExtra.map((p) => normalizarTexto(p)).filter(Boolean),
  ];
  return sinais.some((s) => s.length >= 3 && n.includes(s));
}

/**
 * Nome parece ingrediente que só menciona embalagem/tamanho no texto
 * com alta confiança (descrição entre parênteses).
 * Casos como "Nutella pote 650g" sem estrutura ficam ambíguos.
 */
export function nomePareceIngredienteComMencaoEmbalagem(nome: string): boolean {
  const bruto = String(nome ?? '').trim();
  if (!bruto) return false;
  // Parênteses descrevendo embalagem/tamanho — ex.: "Nutella (embalagem grande)"
  if (/\([^)]*embalag[^)]*\)/i.test(bruto)) return true;
  if (/\([^)]*\b(pote|caixa|saco|pacote|garrafa)\b[^)]*\)/i.test(bruto)) return true;
  return false;
}

export function classificarTipoInsumoImportacao(input: {
  nome: string;
  categoriaBruta?: string;
  /** Região/catálogo detectado com confiança estrutural */
  tipoRegiao?: 'ingredientes' | 'embalagens' | 'misto' | 'ambiguo' | null;
  cabecalhoNome?: string | null;
  cabecalhos?: string[];
  palavrasEmbalagem?: string[];
}): ResultadoClassificacaoInsumo {
  // PRIORIDADE 1 — contexto estrutural da região
  if (input.tipoRegiao === 'ingredientes') {
    return { categoria: 'ingrediente', origem: 'estrutura', ambigua: false };
  }
  if (input.tipoRegiao === 'embalagens') {
    return { categoria: 'embalagem', origem: 'estrutura', ambigua: false };
  }

  // PRIORIDADE 2 — cabeçalhos / semântica da tabela
  const porCabecalho = inferirTipoPorCabecalhos(input.cabecalhoNome, input.cabecalhos);
  if (porCabecalho === 'ingrediente') {
    return { categoria: 'ingrediente', origem: 'estrutura', ambigua: false };
  }
  if (porCabecalho === 'embalagem') {
    return { categoria: 'embalagem', origem: 'estrutura', ambigua: false };
  }

  // Categoria explícita de TIPO (Ingrediente / Embalagem) — não "Recheios e Caldas"
  const explicita = parseTipoInsumoExplicito(input.categoriaBruta ?? '');
  if (explicita) {
    return { categoria: explicita, origem: 'explicita', ambigua: false };
  }

  // PRIORIDADE 3 — palavras auxiliares (nunca definitivas sozinhas)
  const pareceMencao =
    nomePareceIngredienteComMencaoEmbalagem(input.nome);
  const sinalNome = nomeTemSinalEmbalagem(input.nome, input.palavrasEmbalagem ?? []);

  if (pareceMencao) {
    return {
      categoria: 'ingrediente',
      origem: 'padrao',
      ambigua: false,
      mensagem: 'Nome menciona embalagem/tamanho, mas parece descrever um ingrediente.',
    };
  }

  if (sinalNome) {
    return {
      categoria: 'ingrediente',
      origem: 'auxiliar',
      ambigua: true,
      mensagem:
        'Não conseguimos determinar se este item é um ingrediente ou uma embalagem. Confirme na revisão.',
    };
  }

  return { categoria: 'ingrediente', origem: 'padrao', ambigua: false };
}
