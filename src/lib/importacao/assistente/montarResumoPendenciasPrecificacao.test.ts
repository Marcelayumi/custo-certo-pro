import { describe, expect, it } from 'vitest';
import { montarResumoPendenciasPrecificacao } from '@/lib/importacao/assistente/montarResumoPendenciasPrecificacao';
import type { ProdutoListItem } from '@/lib/api/productMappers';

function produto(parcial: Partial<ProdutoListItem> & { id: string; nome: string }): ProdutoListItem {
  return {
    tipo: 'unitario',
    preco_venda: 10,
    tempo_producao: 30,
    rendimento: 1,
    categoria: 'doce',
    ativo: true,
    ...parcial,
  } as ProdutoListItem;
}

describe('montarResumoPendenciasPrecificacao', () => {
  it('conta produtos sem tempo e prontos para precificar', () => {
    const r = montarResumoPendenciasPrecificacao({
      produtos: [
        produto({ id: '1', nome: 'A', tempo_producao: 40, preco_venda: 12 }),
        produto({ id: '2', nome: 'B', tempo_producao: 0, preco_venda: 12 }),
        produto({ id: '3', nome: 'C', tempo_producao: 20, preco_venda: 0 }),
      ],
      produtosCriadosNaSessao: 3,
    });
    expect(r.produtosImportados).toBe(3);
    expect(r.precisamTempo).toBe(1);
    expect(r.prontosParaPrecificar).toBe(1);
  });
});
