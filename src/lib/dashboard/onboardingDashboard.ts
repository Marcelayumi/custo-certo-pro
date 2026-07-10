import type { ProdutoListItem } from '@/lib/api/productMappers';
import type { FichaResumo } from '@/lib/products/enrichProdutos';

export type PassoOnboardingId =
  | 'ingredientes'
  | 'produtos'
  | 'ficha_tecnica'
  | 'precificacao'
  | 'dashboard_completo';

export type PassoOnboarding = {
  id: PassoOnboardingId;
  rotulo: string;
  concluido: boolean;
};

export type OnboardingDashboardInput = {
  totalIngredientes: number;
  totalProdutos: number;
  fichasResumo: FichaResumo[];
  produtos: ProdutoListItem[];
};

/** Usuário ainda não iniciou a configuração básica do sistema. */
export function onboardingPendente(input: OnboardingDashboardInput): boolean {
  return input.totalIngredientes === 0 || input.totalProdutos === 0;
}

/** Dashboard sem dados suficientes para exibir indicadores. */
export function dashboardVazio(input: OnboardingDashboardInput): boolean {
  return input.totalProdutos === 0;
}

export function temFichaTecnicaCadastrada(fichasResumo: FichaResumo[]): boolean {
  return fichasResumo.some(
    (ficha) => (ficha.quantidadeItens ?? 0) > 0 || Number(ficha.custo_total) > 0,
  );
}

export function temPrecificacaoRealizada(produtos: ProdutoListItem[]): boolean {
  return produtos.some(
    (produto) => produto.tipo !== 'preparo' && Number(produto.preco_venda) > 0,
  );
}

export function calcularPassosOnboarding(input: OnboardingDashboardInput): PassoOnboarding[] {
  const temIngredientes = input.totalIngredientes > 0;
  const temProdutos = input.totalProdutos > 0;
  const temFicha = temFichaTecnicaCadastrada(input.fichasResumo);
  const temPreco = temPrecificacaoRealizada(input.produtos);
  const dashboardCompleto = temIngredientes && temProdutos && temFicha && temPreco;

  return [
    { id: 'ingredientes', rotulo: 'Ingredientes e embalagens', concluido: temIngredientes },
    { id: 'produtos', rotulo: 'Produtos', concluido: temProdutos },
    { id: 'ficha_tecnica', rotulo: 'Ficha técnica', concluido: temFicha },
    { id: 'precificacao', rotulo: 'Precificação', concluido: temPreco },
    { id: 'dashboard_completo', rotulo: 'Dashboard completo', concluido: dashboardCompleto },
  ];
}

export const PASSOS_ORDEM_IDEAL = [
  'Cadastrar ingredientes e embalagens',
  'Cadastrar produtos',
  'Criar fichas técnicas dos produtos produzidos',
  'Precificar produtos e revisar margens',
  'Lançar custos fixos e variáveis',
  'Acompanhar metas e relatórios',
] as const;
