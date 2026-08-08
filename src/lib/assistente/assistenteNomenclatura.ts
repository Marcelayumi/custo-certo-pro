/**
 * Glossário e mensagens-padrão do Assistente Inteligente.
 * Mantém nomenclatura e tom consistentes entre módulos.
 */

export const TITULO_ASSISTENTE = 'Assistente Inteligente';

export const ROTULO_CTA_RESOLVER = 'Resolver pendências';

/** Títulos de pendência (modal e listas). */
export const TITULO_PENDENCIA = {
  prejuizo: 'Produtos com prejuízo',
  'margem-negativa': 'Produtos com margem negativa',
  'margem-baixa': 'Produtos com margem baixa',
  'sem-preco': 'Produtos sem preço',
  'sem-ficha': 'Produtos sem ficha técnica',
  'custo-desatualizado': 'Produtos com custos desatualizados',
  'sem-tempo': 'Produtos sem tempo de produção',
  'sem-categoria': 'Produtos sem categoria',
  outros: 'Produtos classificados como "Outros"',
  'sem-embalagem': 'Fichas sem embalagem',
  'sem-rendimento': 'Fichas sem rendimento',
  'bases-nao-utilizadas': 'Bases não utilizadas',
  'revisar-unidade': 'Verificar unidade utilizada',
  'em-risco': 'Produtos com risco de prejuízo',
  'media-vendas': 'Média de unidades',
} as const;

export type TituloPendenciaId = keyof typeof TITULO_PENDENCIA;

export const MENSAGEM_RESUMO_ASSISTENTE = {
  excelente:
    'Seu negócio está organizado. Continue acompanhando seus indicadores.',
  atencao:
    'Algumas pendências podem impactar seus resultados. Recomendamos resolvê-las.',
  critico:
    'Existem problemas que podem gerar prejuízo. Priorize as correções abaixo.',
} as const;

/**
 * Custos desatualizados no Assistente não devem repetir produtos sem ficha:
 * sem ficha o custo já não pode ser calculado — a pendência correta é "sem ficha".
 */
export function quantidadeCustoDesatualizadoSemDuplicarSemFicha(
  custoDesatualizado: number,
  semFicha: number,
): number {
  return Math.max(0, custoDesatualizado - semFicha);
}
