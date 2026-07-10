export type ParticipanteProducao = {
  id: string;
  nome: string;
  valorMensal: number;
};

type ParticipanteExtraPersistido = {
  id: string;
  nome: string;
  valorMensal: number;
};

const STORAGE_PREFIX = 'custocerto-participantes-producao-extra';

function storageKey(negocioId: string): string {
  return `${STORAGE_PREFIX}:${negocioId}`;
}

export function loadParticipantesExtras(negocioId: string): ParticipanteProducao[] {
  if (!negocioId) return [];
  try {
    const raw = localStorage.getItem(storageKey(negocioId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ParticipanteExtraPersistido[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.valorMensal === 'number')
      .map((item) => ({
        id: item.id || crypto.randomUUID(),
        nome: item.nome ?? '',
        valorMensal: Math.max(0, Number(item.valorMensal) || 0),
      }));
  } catch {
    return [];
  }
}

export function saveParticipantesExtras(
  negocioId: string,
  extras: ParticipanteProducao[],
): void {
  if (!negocioId) return;
  const payload: ParticipanteExtraPersistido[] = extras.map((item) => ({
    id: item.id,
    nome: item.nome,
    valorMensal: Math.max(0, Number(item.valorMensal) || 0),
  }));
  localStorage.setItem(storageKey(negocioId), JSON.stringify(payload));
}

export function totalEquipeProducao(participantes: ParticipanteProducao[]): number {
  return participantes.reduce((acc, item) => acc + Math.max(0, Number(item.valorMensal) || 0), 0);
}
