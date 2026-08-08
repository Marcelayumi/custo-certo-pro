export type {
  ClassificacaoInteligenteSugerida,
  ConfiancaClassificacaoInteligente,
  FonteClassificacaoInteligente,
  ProdutoEntradaClassificacaoInteligente,
  ResultadoClassificacaoInteligente,
  SugestaoClassificacaoInteligente,
} from '@/lib/importacao/classificacaoInteligente/tipos';

export {
  analisarClassificacaoInteligenteProdutos,
  escolhaParaTipoCategoria,
  montarUsoEntreProdutosDoLote,
  rotuloClassificacaoInteligente,
  rotuloConfiancaClassificacao,
} from '@/lib/importacao/classificacaoInteligente/analisarClassificacaoProdutos';

export { montarEntradasClassificacaoInteligente } from '@/lib/importacao/classificacaoInteligente/montarEntradasClassificacao';
