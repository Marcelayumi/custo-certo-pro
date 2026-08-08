import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTenantId } from '@/lib/auth/tenantScope';
import {
  buildGuidedCelebration,
  clearStoredGuidedCelebration,
  readStoredGuidedCelebration,
  writeStoredGuidedCelebration,
  type GuidedCelebration,
  type GuidedCelebrationContext,
  type GuidedMilestoneId,
} from '@/lib/onboarding/guidedOnboarding';

export function useGuidedCelebration() {
  const navigate = useNavigate();
  const location = useLocation();
  const tenantId = useTenantId();
  const [celebration, setCelebration] = useState<GuidedCelebration | null>(null);

  useEffect(() => {
    const stored = readStoredGuidedCelebration(tenantId, location.pathname);
    setCelebration(stored);
  }, [tenantId, location.pathname]);

  const showCelebration = useCallback(
    (id: GuidedMilestoneId, context: GuidedCelebrationContext = {}) => {
      if (!tenantId) return;
      const next = buildGuidedCelebration(id, context);
      setCelebration(next);
      writeStoredGuidedCelebration(tenantId, next, location.pathname, context);
    },
    [tenantId, location.pathname],
  );

  const irParaProximo = useCallback(() => {
    if (!celebration) return;
    const destino = celebration.rotaProxima;
    clearStoredGuidedCelebration(tenantId);
    setCelebration(null);
    navigate(destino);
  }, [celebration, navigate, tenantId]);

  return {
    celebration,
    showCelebration,
    irParaProximo,
  };
}
