import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';

export type TipoCorrecaoInteligente =
  | 'quantidade-extenso'
  | 'quantidade-unidade-juntas'
  | 'unidade-normalizada'
  | 'unidade-escolha'
  | 'quantidade-vazia'
  | 'quantidade-invalida';

export type ConfiancaCorrecao = 'alta' | 'media' | 'baixa';

export type EstadoCorrecaoInteligente = 'aceita' | 'restaurada' | 'pendente';

export type PatchCelulaCorrecao = {
  /** Índice da linha nos dados brutos (0-based). */
  indiceLinha: number;
  /** Nome da coluna na planilha. */
  coluna: string;
  valorOriginal: string;
  valorCorrigido: string;
};

/** Metadados de linha para a UI — não altera regras de correção. */
export type DetalheLinhaCorrecao = {
  produto: string;
  ingrediente: string;
  quantidade: string;
  unidade: string;
  indiceLinha: number;
};

export type CorrecaoInteligente = {
  id: string;
  tipo: TipoCorrecaoInteligente;
  confianca: ConfiancaCorrecao;
  /** Aceita automaticamente se alta/média; baixa fica pendente. */
  estado: EstadoCorrecaoInteligente;
  titulo: string;
  valorOriginal: string;
  valorCorrigidoExibicao: string;
  /** Quando tipo = unidade-escolha, o usuário precisa escolher. */
  unidadeEscolhida?: UnidadeCompra;
  unidadeBruta?: string;
  patches: PatchCelulaCorrecao[];
  /** Contexto auxiliar (produto/ingrediente) para a UI. */
  contexto?: string;
  /** Detalhe estruturado da linha da planilha (produto, ingrediente, etc.). */
  detalhe?: DetalheLinhaCorrecao;
  /** Origem no lote (arquivo/aba). */
  origemItemId?: string;
};

export type ResumoCorrecoesInteligentes = {
  totalInconsistencias: number;
  corrigidasAutomaticamente: number;
  precisamConfirmacao: number;
  precisamUsuario: number;
};

export type EstatisticasCorrecoesAplicadas = {
  quantidadePorExtenso: number;
  unidadesNormalizadas: number;
  quantidadeUnidadeSeparadas: number;
};

export type ResultadoAnaliseCorrecoes = {
  correcoes: CorrecaoInteligente[];
  resumo: ResumoCorrecoesInteligentes;
};

export function rotuloUnidadeExibicao(unidade: UnidadeCompra): string {
  return unidade === 'unidade' ? 'un' : unidade;
}

export function formatarQuantidadeExibicao(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(n).replace('.', ',');
}

export function contagemEstatisticasCorrecoes(
  correcoes: CorrecaoInteligente[],
): EstatisticasCorrecoesAplicadas {
  const aceitas = correcoes.filter((c) => c.estado === 'aceita');
  return {
    quantidadePorExtenso: aceitas.filter((c) => c.tipo === 'quantidade-extenso').length,
    unidadesNormalizadas: aceitas.filter((c) => c.tipo === 'unidade-normalizada').length,
    quantidadeUnidadeSeparadas: aceitas.filter((c) => c.tipo === 'quantidade-unidade-juntas')
      .length,
  };
}

export function resumirCorrecoes(correcoes: CorrecaoInteligente[]): ResumoCorrecoesInteligentes {
  const corrigidasAutomaticamente = correcoes.filter(
    (c) =>
      c.estado === 'aceita' &&
      (c.confianca === 'alta' || c.confianca === 'media') &&
      c.tipo !== 'unidade-escolha',
  ).length;
  const precisamConfirmacao = correcoes.filter(
    (c) =>
      (c.confianca === 'media' || c.confianca === 'alta') &&
      c.tipo !== 'unidade-escolha' &&
      c.tipo !== 'quantidade-vazia' &&
      c.tipo !== 'quantidade-invalida',
  ).length;
  const precisamUsuario = correcoes.filter(
    (c) =>
      c.confianca === 'baixa' ||
      c.tipo === 'unidade-escolha' ||
      c.tipo === 'quantidade-vazia' ||
      c.tipo === 'quantidade-invalida',
  ).length;

  return {
    totalInconsistencias: correcoes.length,
    corrigidasAutomaticamente,
    precisamConfirmacao,
    precisamUsuario,
  };
}
