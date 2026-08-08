import { normalizarTexto } from '@/lib/importacao/texto';
import { normalizarPalavraEmbalagem } from '@/lib/importacao/embalagens/preferenciaPalavrasEmbalagem';
import { nomePareceIngredienteComMencaoEmbalagem } from '@/lib/importacao/insumos/classificarTipoInsumoImportacao';

/**
 * Detecção sugestiva de embalagens a partir de palavras ensinadas pelo usuário.
 * Não altera parser nem regras de importação — apenas sugere para confirmação na UX.
 * Palavras são sinais auxiliares: itens duvidosos (ex. "Nutella (embalagem grande)")
 * ficam desmarcados por padrão.
 */

/** Conteúdos tipicamente de ingrediente após "de/da/do" (ex.: caixa de leite). */
const CONTEUDOS_INGREDIENTE = [
  'leite',
  'farinha',
  'oleo',
  'óleo',
  'acucar',
  'açúcar',
  'creme',
  'chocolate',
  'manteiga',
  'margarina',
  'ovos',
  'ovo',
  'sal',
  'fermento',
  'amido',
  'fuba',
  'fubá',
  'milho',
  'arroz',
  'feijao',
  'feijão',
  'agua',
  'água',
  'vinagre',
  'molho',
  'recheio',
  'cobertura',
  'condensado',
  'creme de leite',
  'nata',
  'queijo',
  'presunto',
  'bacon',
  'frango',
  'carne',
  'peixe',
  'camarao',
  'camarão',
];

export type CandidatoEmbalagemSugerida = {
  nome: string;
  nomeNormalizado: string;
  palavraMatch: string;
  duvidoso: boolean;
  motivoDuvida?: string;
};

function nomeContemPalavra(nomeNorm: string, palavraNorm: string): boolean {
  if (!palavraNorm) return false;
  if (nomeNorm === palavraNorm) return true;

  const tokens = nomeNorm.split(/\s+/).filter(Boolean);
  if (tokens.includes(palavraNorm)) return true;

  // Substring para marcas compostas, evitando prefixos ("saco" ≠ "sacola")
  if (palavraNorm.length >= 3 && nomeNorm.includes(palavraNorm)) {
    const conflitoDePrefixo = tokens.some(
      (t) => t.startsWith(palavraNorm) && t.length > palavraNorm.length,
    );
    if (!conflitoDePrefixo) return true;
  }

  return false;
}

export function avaliarDuvidaEmbalagem(nome: string, palavraMatch: string): {
  duvidoso: boolean;
  motivoDuvida?: string;
} {
  const nomeNorm = normalizarTexto(nome);
  const palavraNorm = normalizarPalavraEmbalagem(palavraMatch);

  if (nomePareceIngredienteComMencaoEmbalagem(nome)) {
    return {
      duvidoso: true,
      motivoDuvida:
        'O nome parece um ingrediente que só menciona a embalagem/tamanho (ex.: "Nutella (embalagem grande)").',
    };
  }

  // "caixa de leite", "saco de farinha", "garrafa de oleo"
  for (const conteudo of CONTEUDOS_INGREDIENTE) {
    const conteudoNorm = normalizarPalavraEmbalagem(conteudo);
    const padroes = [
      `${palavraNorm} de ${conteudoNorm}`,
      `${palavraNorm} da ${conteudoNorm}`,
      `${palavraNorm} do ${conteudoNorm}`,
      `${palavraNorm} com ${conteudoNorm}`,
    ];
    if (padroes.some((p) => nomeNorm.includes(p))) {
      return {
        duvidoso: true,
        motivoDuvida: `Pode ser ingrediente (ex.: "${palavraMatch} de ${conteudo}").`,
      };
    }
  }

  // Nome começa com o conteúdo alimentício (raro, mas útil)
  if (
    CONTEUDOS_INGREDIENTE.some((c) => {
      const cNorm = normalizarPalavraEmbalagem(c);
      return nomeNorm.startsWith(`${cNorm} `) || nomeNorm === cNorm;
    }) &&
    !nomeNorm.startsWith(palavraNorm)
  ) {
    return {
      duvidoso: true,
      motivoDuvida: 'O nome parece descrever um alimento, não uma embalagem.',
    };
  }

  return { duvidoso: false };
}

export function detectarEmbalagensSugeridas(input: {
  nomes: string[];
  palavras: string[];
}): CandidatoEmbalagemSugerida[] {
  const palavras = input.palavras
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => ({ original: p, norm: normalizarPalavraEmbalagem(p) }))
    .filter((p) => p.norm.length > 0);

  if (palavras.length === 0) return [];

  const porNome = new Map<string, CandidatoEmbalagemSugerida>();

  for (const nomeBruto of input.nomes) {
    const nome = String(nomeBruto ?? '').trim();
    if (!nome) continue;
    const nomeNorm = normalizarTexto(nome);

    for (const palavra of palavras) {
      if (!nomeContemPalavra(nomeNorm, palavra.norm)) continue;
      const duvida = avaliarDuvidaEmbalagem(nome, palavra.original);
      const atual = porNome.get(nomeNorm);
      const candidato: CandidatoEmbalagemSugerida = {
        nome,
        nomeNormalizado: nomeNorm,
        palavraMatch: palavra.original,
        duvidoso: duvida.duvidoso,
        motivoDuvida: duvida.motivoDuvida,
      };
      // Prefere manter o primeiro match; se o atual não é duvidoso e o novo é, mantém o atual
      if (!atual) {
        porNome.set(nomeNorm, candidato);
      } else if (atual.duvidoso && !candidato.duvidoso) {
        porNome.set(nomeNorm, candidato);
      }
      break;
    }
  }

  return Array.from(porNome.values()).sort((a, b) =>
    a.nome.localeCompare(b.nome, 'pt-BR'),
  );
}
