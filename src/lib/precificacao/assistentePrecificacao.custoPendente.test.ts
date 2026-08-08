import { describe, expect, it } from 'vitest';
import {
  calcularAcaoPrioritaria,
  listarCategoriasPendenciasModal,
} from './assistentePrecificacao';

describe('assistentePrecificacao — custo não determinado', () => {
  it('prioriza custo não determinado e cria categoria com CTA para ficha', () => {
    const resumo = {
      semFicha: 0,
      semPreco: 0,
      emRisco: 0,
      comPrejuizo: 0,
      margemBaixa: 0,
      precificados: 1,
      custoDesatualizado: 0,
      semTempoProducao: 0,
      custoNaoDeterminado: 1,
    };
    const acao = calcularAcaoPrioritaria(resumo);
    expect(acao.acao).toBe('filtrar-custo-nao-determinado');
    expect(acao.botaoRotulo).toBe('Abrir ficha técnica');
    expect(acao.mensagem).toMatch(/custo pendente/i);
    expect(acao.mensagem).not.toMatch(/R\$\s*0/);

    const cats = listarCategoriasPendenciasModal(resumo);
    const cat = cats.find((c) => c.id === 'custo-nao-determinado');
    expect(cat?.botaoRotulo).toBe('Abrir ficha técnica');
    expect(cat?.quantidade).toBe(1);
  });

  it('trata sem preço como recomendação de baixa prioridade', () => {
    const acao = calcularAcaoPrioritaria({
      semFicha: 0,
      semPreco: 2,
      emRisco: 0,
      comPrejuizo: 0,
      margemBaixa: 0,
      precificados: 0,
      custoDesatualizado: 0,
      semTempoProducao: 0,
      custoNaoDeterminado: 0,
    });
    expect(acao.titulo).toMatch(/Preço ainda não definido/i);
    expect(acao.mensagem).toMatch(/quando quiser/i);
  });
});
