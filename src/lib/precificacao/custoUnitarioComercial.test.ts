import { describe, expect, it } from 'vitest';
import { custoFixoRateadoPorUnidade } from './custoUnitarioComercial';
import type { CustoFixoLegado } from '@/lib/api/custoMappers';

describe('custoFixoRateadoPorUnidade', () => {
  it('divide o total de custos fixos pelo volume mensal (homologação: 925 ÷ 1.255)', () => {
    const custosFixos: CustoFixoLegado[] = [
      {
        id: '1',
        nome: 'Total fixo',
        valor: 925,
        ativo: true,
        compartilhado: false,
        percentual_negocio: 100,
        created_at: '',
        updated_at: '',
      },
    ];

    const resultado = custoFixoRateadoPorUnidade(custosFixos, 1255, false);

    expect(resultado).toBeCloseTo(0.73705, 4);
    expect(resultado).toBeCloseTo(925 / 1255, 10);
  });
});
