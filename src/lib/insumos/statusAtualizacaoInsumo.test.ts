import { describe, expect, it } from 'vitest';
import {
  formatarUltimaAtualizacaoRelativa,
  resolverBadgeAtualizacaoInsumo,
} from './statusAtualizacaoInsumo';

describe('formatarUltimaAtualizacaoRelativa', () => {
  const agora = new Date(2026, 6, 15, 12, 0, 0); // 15/07/2026

  it('retorna Hoje para a mesma data', () => {
    expect(formatarUltimaAtualizacaoRelativa('2026-07-15T08:00:00', agora)).toBe('Hoje');
  });

  it('retorna dias relativos', () => {
    expect(formatarUltimaAtualizacaoRelativa('2026-07-14T10:00:00', agora)).toBe('Há 1 dia');
    expect(formatarUltimaAtualizacaoRelativa('2026-07-03T10:00:00', agora)).toBe('Há 12 dias');
  });

  it('retorna meses relativos', () => {
    expect(formatarUltimaAtualizacaoRelativa('2026-04-15T10:00:00', agora)).toBe('Há 3 meses');
  });

  it('trata entrada inválida', () => {
    expect(formatarUltimaAtualizacaoRelativa(null)).toBe('—');
    expect(formatarUltimaAtualizacaoRelativa('nao-e-data')).toBe('—');
  });
});

describe('resolverBadgeAtualizacaoInsumo', () => {
  it('não exibe badge enquanto a regra futura não existir', () => {
    expect(resolverBadgeAtualizacaoInsumo('2026-07-15T08:00:00')).toBeNull();
  });
});
