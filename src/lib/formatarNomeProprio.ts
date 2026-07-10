const PREPOSICOES_MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

function capitalizarPalavra(palavra: string): string {
  if (!palavra) return palavra;
  const minuscula = palavra.toLocaleLowerCase('pt-BR');
  return minuscula.charAt(0).toLocaleUpperCase('pt-BR') + minuscula.slice(1);
}

/**
 * Formata nomes próprios apenas para exibição (produtos, ingredientes, usuários, etc.).
 * Não altera o valor persistido nem o retorno da API.
 */
export function formatarNomeProprioExibicao(nome: string): string {
  if (!nome || typeof nome !== 'string') return '';

  const normalizado = nome.trim().replace(/\s+/g, ' ');
  if (!normalizado) return '';

  return normalizado
    .split(' ')
    .map((palavra, indice) => {
      const minuscula = palavra.toLocaleLowerCase('pt-BR');
      if (indice > 0 && PREPOSICOES_MINUSCULAS.has(minuscula)) {
        return minuscula;
      }
      return capitalizarPalavra(palavra);
    })
    .join(' ');
}
