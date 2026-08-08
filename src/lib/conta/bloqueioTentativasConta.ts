/**
 * Bloqueio local por tentativas incorretas em alterações sensíveis da conta.
 * Reutilizável para e-mail, senha etc. Não afeta o login.
 */

export type TipoBloqueioConta = 'email' | 'senha';

export type RegistroTentativasConta = {
  tentativas: number;
  /** ISO da última tentativa incorreta */
  ultimaTentativaEm: string | null;
  /** ISO do desbloqueio, se bloqueado */
  desbloqueioEm: string | null;
};

const MAX_TENTATIVAS = 3;
const BLOQUEIO_MS = 60 * 60 * 1000; // 1 hora

const storageKey = (userId: string, tipo: TipoBloqueioConta) =>
  `custocerto:bloqueio-conta:${tipo}:${userId}`;

const VAZIO: RegistroTentativasConta = {
  tentativas: 0,
  ultimaTentativaEm: null,
  desbloqueioEm: null,
};

export function carregarRegistroTentativas(
  userId: string,
  tipo: TipoBloqueioConta,
): RegistroTentativasConta {
  try {
    const raw = localStorage.getItem(storageKey(userId, tipo));
    if (!raw) return { ...VAZIO };
    const parsed = JSON.parse(raw) as RegistroTentativasConta;
    return { ...VAZIO, ...parsed };
  } catch {
    return { ...VAZIO };
  }
}

function salvarRegistro(
  userId: string,
  tipo: TipoBloqueioConta,
  registro: RegistroTentativasConta,
): void {
  try {
    localStorage.setItem(storageKey(userId, tipo), JSON.stringify(registro));
  } catch {
    /* ignore */
  }
}

export type StatusBloqueioConta =
  | { bloqueado: false; tentativas: number; restantes: number }
  | {
      bloqueado: true;
      tentativas: number;
      restantes: 0;
      desbloqueioEm: Date;
      mensagem: string;
    };

const MENSAGEM_BLOQUEIO_EMAIL =
  'Por segurança, sua conta foi temporariamente bloqueada para alterações de e-mail. Tente novamente em aproximadamente 1 hora.';

export function obterStatusBloqueio(
  userId: string,
  tipo: TipoBloqueioConta,
): StatusBloqueioConta {
  const registro = carregarRegistroTentativas(userId, tipo);
  const agora = Date.now();

  if (registro.desbloqueioEm) {
    const ate = new Date(registro.desbloqueioEm).getTime();
    if (Number.isFinite(ate) && ate > agora) {
      return {
        bloqueado: true,
        tentativas: registro.tentativas,
        restantes: 0,
        desbloqueioEm: new Date(ate),
        mensagem: tipo === 'email' ? MENSAGEM_BLOQUEIO_EMAIL : MENSAGEM_BLOQUEIO_EMAIL.replace(
          'alterações de e-mail',
          'alterações de senha',
        ),
      };
    }
    // Expirou — limpa
    salvarRegistro(userId, tipo, { ...VAZIO });
    return { bloqueado: false, tentativas: 0, restantes: MAX_TENTATIVAS };
  }

  return {
    bloqueado: false,
    tentativas: registro.tentativas,
    restantes: Math.max(0, MAX_TENTATIVAS - registro.tentativas),
  };
}

/** Registra tentativa incorreta. Retorna status após o registro. */
export function registrarTentativaIncorreta(
  userId: string,
  tipo: TipoBloqueioConta,
): StatusBloqueioConta {
  const agora = new Date();
  const atual = carregarRegistroTentativas(userId, tipo);

  // Se ainda bloqueado, não incrementa
  const statusAtual = obterStatusBloqueio(userId, tipo);
  if (statusAtual.bloqueado) return statusAtual;

  const tentativas = atual.tentativas + 1;
  const registro: RegistroTentativasConta = {
    tentativas,
    ultimaTentativaEm: agora.toISOString(),
    desbloqueioEm:
      tentativas >= MAX_TENTATIVAS
        ? new Date(agora.getTime() + BLOQUEIO_MS).toISOString()
        : null,
  };
  salvarRegistro(userId, tipo, registro);
  return obterStatusBloqueio(userId, tipo);
}

/** Zera tentativas após sucesso autenticado. */
export function limparTentativas(userId: string, tipo: TipoBloqueioConta): void {
  salvarRegistro(userId, tipo, { ...VAZIO });
}

export const BLOQUEIO_CONTA = {
  maxTentativas: MAX_TENTATIVAS,
  bloqueioMs: BLOQUEIO_MS,
  mensagemEmail: MENSAGEM_BLOQUEIO_EMAIL,
} as const;
