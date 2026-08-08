import { describe, expect, it } from 'vitest';
import {
  diagnosticarCustoEmbalagemNaFicha,
  rotuloCustoPendente,
} from '@/lib/fichas/diagnosticoCustoEmbalagem';
import { formatarMoeda } from '@/lib/formatters';

describe('diagnosticarCustoEmbalagemNaFicha', () => {
  it('Celofane 60 × 0,14 = 8,40 sem inconsistência', () => {
    const d = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 60,
      custoUnitarioCatalogo: 0.14,
      unidadeBaseCatalogo: 'unidade',
      unidadeUsoFicha: 'unidade',
    });
    expect(d.inconsistente).toBe(false);
    expect(d.custoPendente).toBe(false);
    expect(d.subtotal).toBeCloseTo(8.4, 2);
    expect(d.motivo).toBeNull();
  });

  it('Fita 6 × 0,60 = 3,60 sem inconsistência', () => {
    const d = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 6,
      custoUnitarioCatalogo: 0.6,
      unidadeBaseCatalogo: 'unidade',
      unidadeUsoFicha: 'unidade',
    });
    expect(d.inconsistente).toBe(false);
    expect(d.custoPendente).toBe(false);
    expect(d.subtotal).toBeCloseTo(3.6, 2);
  });

  it('proteção primária: mm × un gera custo pendente (não exibir como R$ 0,00)', () => {
    const d = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 6,
      custoUnitarioCatalogo: 0.4,
      nomeItem: 'Fita de Cetim',
      unidadeBaseCatalogo: 'mm',
      unidadeUsoFicha: 'unidade',
    });
    expect(d.inconsistente).toBe(true);
    expect(d.incompatibilidadeDimensional).toBe(true);
    expect(d.custoPendente).toBe(true);
    expect(d.subtotal).toBeCloseTo(2.4, 2);
    expect(rotuloCustoPendente()).toBe('A revisar');
    expect(d.motivo).toMatch(/revisada|equivalência|pode estar correto/i);
    expect(d.motivo).not.toMatch(/próximo de zero/i);
  });

  it('proteção secundária: subtotal ~0 gera custo pendente (não R$ 0,00 na UI)', () => {
    const d = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 6,
      custoUnitarioCatalogo: 0.0006,
      nomeItem: 'Fita de Cetim',
      unidadeBaseCatalogo: 'unidade',
      unidadeUsoFicha: 'unidade',
    });
    expect(d.inconsistente).toBe(true);
    expect(d.custoPendente).toBe(true);
    expect(d.subtotal).toBeCloseTo(0.0036, 6);
    expect(formatarMoeda(d.subtotal)).toBe('R$\xa00,00');
    // UI deve preferir rotuloCustoPendente() quando custoPendente
    expect(d.custoPendente ? rotuloCustoPendente() : formatarMoeda(d.subtotal)).toBe(
      'A revisar',
    );
  });

  it('detecta custo unitário ausente no catálogo como pendente', () => {
    const d = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 6,
      custoUnitarioCatalogo: 0,
      unidadeBaseCatalogo: 'unidade',
    });
    expect(d.inconsistente).toBe(true);
    expect(d.custoPendente).toBe(true);
    expect(d.motivo).toMatch(/sem custo/i);
  });
});
