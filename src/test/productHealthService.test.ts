import { describe, expect, it } from 'vitest';
import { ProductHealthService } from '@/lib/productHealth/ProductHealthService';

describe('ProductHealthService', () => {
  const service = new ProductHealthService();

  it('classifica produto saudável como POSITIVE e elegível a destaque', () => {
    const health = service.avaliar({
      id: '1',
      nome: 'Brownie',
      tipo: 'unitario',
      precoVenda: 15,
      custoProducao: 4,
      temFichaTecnica: true,
      taxasPercentuais: 0,
      taxasFixas: 0,
    });

    expect(health.status).toBe('POSITIVE');
    expect(health.podeSerDestaqueLucrativo).toBe(true);
    expect(health.emRiscoFinanceiro).toBe(false);
  });

  it('classifica produto com margem apertada como CRITICAL', () => {
    const health = service.avaliar({
      id: '2',
      nome: 'Suco',
      tipo: 'revenda',
      precoVenda: 10,
      custoProducao: 9.5,
      temFichaTecnica: false,
      taxasPercentuais: 0,
      taxasFixas: 0,
    });

    expect(health.status).toBe('CRITICAL');
    expect(health.podeSerDestaqueLucrativo).toBe(false);
  });

  it('não permite o mesmo produto em destaque lucrativo e em risco', () => {
    const report = service.avaliarCatalogo(
      [
        {
          id: '1',
          nome: 'Brownie',
          tipo: 'unitario',
          preco_venda: 15,
          custo_compra: null,
          rendimento: 1,
          produtos_taxas: [],
          fichas_tecnicas: [{ id: 'f1', custo_total: 40, custo_embalagem: 0 }],
        },
      ],
      [{ produto_id: '1', custo_total: 40 }],
    );

    const dashboard = service.buildDashboardView(report, null, false, [], []);

    if (dashboard.maisLucrativo) {
      expect(dashboard.produtosEmRisco.some((p) => p.produtoId === dashboard.maisLucrativo!.produtoId)).toBe(
        false,
      );
    }
  });
});
