/**
 * Particiona IDs selecionados entre os que podem ser excluídos e os bloqueados
 * (heurística de UI; a API continua sendo a fonte da verdade).
 */
export type ItemBulkBloqueado = {
  id: string;
  nome: string;
  motivo: string;
};

export function particionarExclusaoBulk<T extends { id: string; nome: string }>(input: {
  itens: T[];
  idsSelecionados: string[];
  motivoBloqueio: (item: T) => string | null;
}): {
  liberados: T[];
  bloqueados: ItemBulkBloqueado[];
} {
  const porId = new Map(input.itens.map((i) => [i.id, i]));
  const liberados: T[] = [];
  const bloqueados: ItemBulkBloqueado[] = [];

  for (const id of input.idsSelecionados) {
    const item = porId.get(id);
    if (!item) continue;
    const motivo = input.motivoBloqueio(item);
    if (motivo) {
      bloqueados.push({ id: item.id, nome: item.nome, motivo });
    } else {
      liberados.push(item);
    }
  }

  return { liberados, bloqueados };
}

export function mensagemFeedbackBulkDelete(excluidos: number, falhas: number, rotulo: string): string {
  if (excluidos > 0 && falhas === 0) {
    return excluidos === 1
      ? `1 ${rotulo} excluído.`
      : `${excluidos} ${rotulo}s excluídos.`;
  }
  if (excluidos > 0 && falhas > 0) {
    return `${excluidos} ${rotulo}${excluidos === 1 ? '' : 's'} excluído${excluidos === 1 ? '' : 's'}. ${falhas} não puderam ser excluído${falhas === 1 ? '' : 's'} porque estão em uso.`;
  }
  if (falhas > 0) {
    return `Nenhum item excluído. ${falhas} ${rotulo}${falhas === 1 ? '' : 's'} em uso ou com restrição.`;
  }
  return 'Nenhum item excluído.';
}
