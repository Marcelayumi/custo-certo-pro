import {
  temFichaTecnicaCadastrada,
  temPrecificacaoRealizada,
  type OnboardingDashboardInput,
} from '@/lib/dashboard/onboardingDashboard';
import { rotaPrecificacaoProduto } from '@/lib/navigation/precificacao';

export type GuidedMilestoneId =
  | 'primeiro_ingrediente'
  | 'primeiro_produto'
  | 'primeira_ficha'
  | 'primeira_precificacao'
  | 'primeiros_custos';

export type GuidedCelebrationContext = {
  produtoId?: string;
};

export type GuidedCelebration = {
  id: GuidedMilestoneId;
  mensagemSucesso: string;
  mensagemProximo: string;
  botaoLabel: string;
  rotaProxima: string;
};

const CELEBRATION_COPY: Record<
  GuidedMilestoneId,
  Omit<GuidedCelebration, 'id' | 'rotaProxima'> & {
    rotaProxima: string | ((ctx: GuidedCelebrationContext) => string);
  }
> = {
  primeiro_ingrediente: {
    mensagemSucesso: 'Tudo certo! Seu primeiro ingrediente foi cadastrado com sucesso.',
    mensagemProximo: 'Agora vamos cadastrar seu primeiro produto.',
    botaoLabel: 'Cadastrar produto →',
    rotaProxima: '/produtos',
  },
  primeiro_produto: {
    mensagemSucesso: 'Excelente! Agora vamos montar a ficha técnica desse produto.',
    mensagemProximo: '',
    botaoLabel: 'Criar ficha técnica →',
    rotaProxima: '/fichas-tecnicas',
  },
  primeira_ficha: {
    mensagemSucesso: 'Perfeito! Agora vamos descobrir o preço ideal de venda.',
    mensagemProximo: '',
    botaoLabel: 'Precificar produto →',
    rotaProxima: (ctx) =>
      ctx.produtoId ? rotaPrecificacaoProduto(ctx.produtoId) : '/precificacao',
  },
  primeira_precificacao: {
    mensagemSucesso: 'Preço salvo com sucesso! Continue precificando seus produtos.',
    mensagemProximo: 'Complete a configuração do negócio para obter recomendações mais precisas.',
    botaoLabel: 'Continuar precificando',
    rotaProxima: '/precificacao',
  },
  primeiros_custos: {
    mensagemSucesso: 'Excelente! Os custos do seu negócio já estão configurados.',
    mensagemProximo: 'Agora vamos descobrir quanto realmente cobrar pelos seus produtos.',
    botaoLabel: 'Ir para Precificação →',
    rotaProxima: '/precificacao',
  },
};

export function buildGuidedCelebration(
  id: GuidedMilestoneId,
  ctx: GuidedCelebrationContext = {},
): GuidedCelebration {
  const copy = CELEBRATION_COPY[id];
  const rota =
    typeof copy.rotaProxima === 'function' ? copy.rotaProxima(ctx) : copy.rotaProxima;

  return {
    id,
    mensagemSucesso: copy.mensagemSucesso,
    mensagemProximo: copy.mensagemProximo,
    botaoLabel: copy.botaoLabel,
    rotaProxima: rota,
  };
}

export type GuidedOnboardingSnapshot = OnboardingDashboardInput & {
  totalCustosFixos: number;
  totalCustosVariaveis: number;
};

export function temCustosCadastrados(snapshot: GuidedOnboardingSnapshot): boolean {
  return snapshot.totalCustosFixos > 0 || snapshot.totalCustosVariaveis > 0;
}

/** Configuração inicial completa — usuário pode ver o Dashboard com indicadores reais. */
export function configuracaoInicialCompleta(snapshot: GuidedOnboardingSnapshot): boolean {
  return (
    snapshot.totalIngredientes > 0 &&
    snapshot.totalProdutos > 0 &&
    temFichaTecnicaCadastrada(snapshot.fichasResumo) &&
    temPrecificacaoRealizada(snapshot.produtos) &&
    temCustosCadastrados(snapshot)
  );
}

export function guidedOnboardingAtivo(snapshot: GuidedOnboardingSnapshot): boolean {
  return !configuracaoInicialCompleta(snapshot);
}

export const GUIDED_CELEBRATION_STORAGE_PREFIX = 'custocerto:guided-celebration:';

export type StoredGuidedCelebration = {
  id: GuidedMilestoneId;
  pathname: string;
  context?: GuidedCelebrationContext;
};

export function storageKeyGuidedCelebration(tenantId: string): string {
  return `${GUIDED_CELEBRATION_STORAGE_PREFIX}${tenantId}`;
}

export function readStoredGuidedCelebration(
  tenantId: string | null | undefined,
  pathname: string,
): GuidedCelebration | null {
  if (!tenantId || typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(storageKeyGuidedCelebration(tenantId));
    if (!raw) return null;
    const stored = JSON.parse(raw) as StoredGuidedCelebration;
    if (stored.pathname !== pathname) return null;
    return buildGuidedCelebration(stored.id, stored.context ?? {});
  } catch {
    return null;
  }
}

export function writeStoredGuidedCelebration(
  tenantId: string,
  celebration: GuidedCelebration,
  pathname: string,
  context?: GuidedCelebrationContext,
): void {
  const payload: StoredGuidedCelebration = {
    id: celebration.id,
    pathname,
    context,
  };
  sessionStorage.setItem(storageKeyGuidedCelebration(tenantId), JSON.stringify(payload));
}

export function clearStoredGuidedCelebration(tenantId: string | null | undefined): void {
  if (!tenantId || typeof window === 'undefined') return;
  sessionStorage.removeItem(storageKeyGuidedCelebration(tenantId));
}
