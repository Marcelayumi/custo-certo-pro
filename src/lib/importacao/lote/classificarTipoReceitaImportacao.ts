import { normalizarTexto } from '@/lib/importacao/texto';

export type TipoReceitaImportacao = 'produto-final' | 'base-producao';

export type ConfiancaClassificacaoReceita = 'alta' | 'media' | 'baixa';

export type ClassificacaoReceitaImportacao = {
  tipo: TipoReceitaImportacao;
  confianca: ConfiancaClassificacaoReceita;
  /** Motivo curto para a revisão (transparência). */
  motivo: string;
  /** Nomes das fichas que usam esta como componente (quando alta por cross-ref). */
  usadaPor?: string[];
  /** Se true, a classificação precisa de confirmação do usuário. */
  precisaConfirmar: boolean;
};

const TERMOS_BASE_PRODUCAO = [
  'ganache',
  'recheio',
  'molho',
  'massa',
  'creme',
  'caldo',
  'cobertura',
  'calda',
  'brigadeiro de leite',
  'base ',
  'preparo ',
];

export function nomeSugereBaseProducao(nome: string): boolean {
  const n = normalizarTexto(nome);
  if (!n) return false;
  return TERMOS_BASE_PRODUCAO.some((t) => n === t.trim() || n.includes(t.trim()));
}

/**
 * Classifica receitas do lote: referência cruzada > nome > dúvida.
 * Não altera precificação — só interpretação da importação.
 */
export function classificarTiposReceitaNoLote(
  fichas: Array<{ nomeProduto: string; nomesComponentes: string[] }>,
  confirmacoes?: Record<string, TipoReceitaImportacao>,
): Map<string, ClassificacaoReceitaImportacao> {
  const porChave = new Map<string, ClassificacaoReceitaImportacao>();
  const nomesFichas = new Map(
    fichas.map((f) => [normalizarTexto(f.nomeProduto), f.nomeProduto] as const),
  );

  /** chaveBase → nomes das fichas que a usam */
  const usadaPor = new Map<string, string[]>();

  for (const ficha of fichas) {
    for (const comp of ficha.nomesComponentes) {
      const chaveComp = normalizarTexto(comp);
      if (!chaveComp || !nomesFichas.has(chaveComp)) continue;
      if (chaveComp === normalizarTexto(ficha.nomeProduto)) continue;
      const lista = usadaPor.get(chaveComp) ?? [];
      if (!lista.includes(ficha.nomeProduto)) lista.push(ficha.nomeProduto);
      usadaPor.set(chaveComp, lista);
    }
  }

  for (const ficha of fichas) {
    const chave = normalizarTexto(ficha.nomeProduto);
    const confirmado = confirmacoes?.[chave];
    if (confirmado) {
      porChave.set(chave, {
        tipo: confirmado,
        confianca: 'alta',
        motivo: 'Confirmado por você',
        precisaConfirmar: false,
        usadaPor: usadaPor.get(chave),
      });
      continue;
    }

    const refs = usadaPor.get(chave);
    if (refs && refs.length > 0) {
      porChave.set(chave, {
        tipo: 'base-producao',
        confianca: 'alta',
        motivo: `Usada como componente em: ${refs.join(', ')}`,
        usadaPor: refs,
        precisaConfirmar: false,
      });
      continue;
    }

    if (nomeSugereBaseProducao(ficha.nomeProduto)) {
      porChave.set(chave, {
        tipo: 'base-producao',
        confianca: 'media',
        motivo: 'O nome sugere uma preparação intermediária',
        precisaConfirmar: true,
      });
      continue;
    }

    porChave.set(chave, {
      tipo: 'produto-final',
      confianca: 'baixa',
      motivo: 'Sem evidência de Base — tratado como Produto final',
      precisaConfirmar: false,
    });
  }

  return porChave;
}

/** Nome do componente casa com outra ficha do lote? */
export function componenteEhFichaDoLote(
  nomeComponente: string,
  nomesFichasNorm: Set<string>,
): boolean {
  const chave = normalizarTexto(nomeComponente);
  return !!chave && nomesFichasNorm.has(chave);
}
