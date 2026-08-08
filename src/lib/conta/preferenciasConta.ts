const NOTIF_KEY = (userId: string) => `custocerto:notif:v2:${userId}`;

export type PreferenciasNotificacao = {
  alertasReajusteCustos: boolean;
  produtosAtencao: boolean;
  resumoSemanal: boolean;
  relatorioMensal: boolean;
  novidadesSistema: boolean;
};

const NOTIF_PADRAO: PreferenciasNotificacao = {
  alertasReajusteCustos: true,
  produtosAtencao: true,
  resumoSemanal: true,
  relatorioMensal: true,
  novidadesSistema: true,
};

export function carregarNotificacoesLocal(userId: string): PreferenciasNotificacao {
  try {
    const raw = localStorage.getItem(NOTIF_KEY(userId));
    if (!raw) return { ...NOTIF_PADRAO };
    return { ...NOTIF_PADRAO, ...JSON.parse(raw) };
  } catch {
    return { ...NOTIF_PADRAO };
  }
}

export function salvarNotificacoesLocal(
  userId: string,
  prefs: PreferenciasNotificacao,
): void {
  try {
    localStorage.setItem(NOTIF_KEY(userId), JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}
