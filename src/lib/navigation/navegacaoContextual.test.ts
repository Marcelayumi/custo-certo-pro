import { describe, expect, it, beforeEach } from 'vitest';
import {
  consumirNavegacaoContextual,
  lerNavegacaoContextualPendente,
  limparNavegacaoContextual,
  solicitarNavegacaoContextual,
} from '@/lib/navigation/navegacaoContextual';

describe('navegacaoContextual', () => {
  beforeEach(() => {
    limparNavegacaoContextual();
  });

  it('persiste e consome navegação pelo destino', () => {
    const rota = solicitarNavegacaoContextual({
      origem: 'dashboard',
      pendencia: 'sem-ficha',
      destino: 'fichas-tecnicas',
      mensagemOrientacao: 'teste',
    });

    expect(rota).toContain('/fichas-tecnicas?foco=sem-ficha');
    expect(lerNavegacaoContextualPendente()?.pendencia).toBe('sem-ficha');

    const consumida = consumirNavegacaoContextual('fichas-tecnicas', 'sem-ficha');
    expect(consumida?.mensagemOrientacao).toBe('teste');
    expect(lerNavegacaoContextualPendente()).toBeNull();
  });

  it('não consome destino diferente', () => {
    solicitarNavegacaoContextual({
      origem: 'dashboard',
      pendencia: 'prejuizo',
      destino: 'precificacao',
      produtoIds: ['a', 'b'],
    });

    expect(consumirNavegacaoContextual('fichas-tecnicas')).toBeNull();
    expect(lerNavegacaoContextualPendente()?.destino).toBe('precificacao');
  });
});
