/** Ordenação alfabética padrão para listas e seletores (não usar na composição da ficha técnica). */
export function ordenarAlfabeticamentePorNome<T extends { nome: string }>(lista: T[]): T[] {
  return [...lista].sort((a, b) =>
    a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }),
  );
}

export function ordenarAlfabeticamentePorTexto<T>(
  lista: T[],
  obterTexto: (item: T) => string,
): T[] {
  return [...lista].sort((a, b) =>
    obterTexto(a).localeCompare(obterTexto(b), 'pt-BR', { sensitivity: 'base' }),
  );
}
