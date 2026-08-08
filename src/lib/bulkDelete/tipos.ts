export type BulkDeleteItemResult = {
  id: string;
  nome: string;
  excluido: boolean;
  codigoErro?: string | null;
  mensagemErro?: string | null;
};

export type BulkDeleteResponse = {
  totalSolicitados: number;
  excluidos: number;
  falhas: number;
  itens: BulkDeleteItemResult[];
};

export type BulkDeleteRequest = {
  ids: string[];
};

