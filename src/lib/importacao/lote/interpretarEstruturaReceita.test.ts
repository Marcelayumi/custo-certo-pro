import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import {
  ESCOPO_IMPORTACAO_FICHAS,
  interpretarEstruturaReceitaDaMatriz,
  montarTransparenciaFicha,
  rendimentoEfetivoParaCard,
} from '@/lib/importacao/lote/interpretarEstruturaReceita';
import {
  construirFichasLote,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { planilhaDeAba, planilhaDeMatriz } from '@/lib/importacao/lote/lerFontesImportacao';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import { payloadProdutoImportacaoFicha } from '@/lib/importacao/payloadProdutoFicha';

function matrizBemCasado(): unknown[][] {
  return [
    ['BEM-CASADO'],
    ['Rendimento da Receita', '60 unidades'],
    ['Tempo de preparo', '120 min'],
    [],
    ['Ingrediente', 'Quantidade', 'Unidade'],
    ['Farinha de Trigo', 500, 'g'],
    ['Açúcar Refinado', 200, 'g'],
    ['Ovos', 6, 'un'],
    ['Manteiga', 100, 'g'],
    ['Leite', 200, 'ml'],
    ['Fermento', 10, 'g'],
    [],
    ['EMBALAGENS'],
    ['Embalagem', 'Quantidade', 'Unidade'],
    ['Papel Celofane', 60, 'un'],
    ['Fita de Cetim', 6, 'm'],
    [],
    ['Custos indiretos'],
    ['Gás', '10'],
    ['Energia', '25'],
    ['Água', '15'],
    [],
    ['Mão de obra', 'R$ 30,00'],
    ['Custo total', '82,70'],
    ['Custo por unidade', '1,3783'],
    ['Margem', '130%'],
    ['Preço sugerido', '3,17'],
  ];
}

describe('interpretarEstruturaReceita — cenários obrigatórios', () => {
  it('Cenário 1: rendimento 60 → produção em lote', () => {
    const interp = interpretarEstruturaReceitaDaMatriz([
      ['Rendimento da Receita', '60 unidades'],
    ]);
    expect(interp.rendimento?.valor).toBe(60);
    expect(interp.rendimento?.confianca).toBe('alta');
    expect(interp.modoProducao).toBe('lote');
  });

  it('Cenário 2: rendimento 1 → produção unitária', () => {
    const interp = interpretarEstruturaReceitaDaMatriz([['Rendimento', '1 unidade']]);
    expect(interp.rendimento?.valor).toBe(1);
    expect(interp.modoProducao).toBe('unitaria');
  });

  it('Cenário 3: rendimento inexistente → não assume 1; pendência', () => {
    const interp = interpretarEstruturaReceitaDaMatriz([
      ['Ingrediente', 'Qtd'],
      ['Farinha', '100'],
    ]);
    expect(interp.rendimento).toBeNull();
    expect(interp.modoProducao).toBe('indefinido');
    const efetivo = rendimentoEfetivoParaCard(interp);
    expect(efetivo.valor).toBeNull();
    expect(efetivo.precisaConfirmar).toBe(true);
  });

  it('Cenário 4: número 60 isolado → NÃO é rendimento', () => {
    const interp = interpretarEstruturaReceitaDaMatriz([['60'], ['Farinha', '100 g']]);
    expect(interp.rendimento).toBeNull();
  });

  it('Cenário 5: quantidades são do lote completo (transparência)', () => {
    const t = montarTransparenciaFicha({
      nomeProduto: 'Bem-Casado',
      qtdIngredientes: 6,
      qtdEmbalagens: 2,
      rendimento: 60,
      modoProducao: 'lote',
      tempoMinutos: 120,
      interpretacao: interpretarEstruturaReceitaDaMatriz(matrizBemCasado()),
    });
    const ing = t.oQueSeraImportado.find((i) => i.rotulo.includes('ingrediente'));
    expect(ing?.detalhe).toMatch(/lote completo/i);
  });

  it('Cenário 6: preserva embalagens com quantidades distintas', () => {
    const interp = interpretarEstruturaReceitaDaMatriz(matrizBemCasado());
    expect(interp.embalagensExtras.length).toBeGreaterThanOrEqual(2);
    const papel = interp.embalagensExtras.find((e) =>
      e.nome.toLowerCase().includes('celofane'),
    );
    const fita = interp.embalagensExtras.find((e) => e.nome.toLowerCase().includes('fita'));
    expect(papel?.quantidade).toBe(60);
    expect(fita?.quantidade).toBe(6);
    expect(papel?.quantidade).not.toBe(fita?.quantidade);
  });

  it('Cenário 7: tempo 120 min importado', () => {
    const interp = interpretarEstruturaReceitaDaMatriz([
      ['Tempo de preparo', '120 min'],
    ]);
    expect(interp.tempoPreparoMinutos?.valor).toBe(120);
    expect(interp.tempoPreparoMinutos?.confianca).toBe('alta');
  });

  it('Cenário 8: tempo inexistente → fluxo posterior', () => {
    const interp = interpretarEstruturaReceitaDaMatriz([['Rendimento', '10']]);
    expect(interp.tempoPreparoMinutos).toBeNull();
    const t = montarTransparenciaFicha({
      nomeProduto: 'Bolo',
      qtdIngredientes: 1,
      qtdEmbalagens: 0,
      rendimento: 10,
      modoProducao: 'lote',
      tempoMinutos: null,
      interpretacao: interp,
    });
    expect(t.oQueSeraImportado.some((i) => i.rotulo.includes('Tempo') && i.estado === 'atencao')).toBe(
      true,
    );
  });

  it('Cenário 9: custos indiretos detectados sem importar rateio', () => {
    const interp = interpretarEstruturaReceitaDaMatriz(matrizBemCasado());
    expect(interp.custosIndiretosDetectados.length).toBeGreaterThanOrEqual(2);
    expect(interp.custosIndiretosDetectados.join(' ')).toMatch(/Gás|Energia|Água/i);
  });

  it('Cenário 10: mão de obra detectada sem usar custo calculado', () => {
    const interp = interpretarEstruturaReceitaDaMatriz(matrizBemCasado());
    expect(interp.maoDeObraDetectada).toBe(true);
  });

  it('Cenário 11: valores calculados só como referência', () => {
    const interp = interpretarEstruturaReceitaDaMatriz(matrizBemCasado());
    expect(interp.valoresReferencia.some((v) => v.tipo === 'custo-total')).toBe(true);
    expect(interp.valoresReferencia.some((v) => v.tipo === 'margem')).toBe(true);
    expect(interp.valoresReferencia.some((v) => v.tipo === 'preco-sugerido')).toBe(true);
    const t = montarTransparenciaFicha({
      nomeProduto: 'Bem-Casado',
      qtdIngredientes: 6,
      qtdEmbalagens: 2,
      rendimento: 60,
      modoProducao: 'lote',
      tempoMinutos: 120,
      interpretacao: interp,
    });
    expect(t.valoresReferencia.length).toBeGreaterThan(0);
  });

  it('escopo de importação explica o que não é copiado', () => {
    expect(ESCOPO_IMPORTACAO_FICHAS.naoCopiarCalculados).toMatch(/não serão copiados/i);
    expect(ESCOPO_IMPORTACAO_FICHAS.configurarDepoisTitulo).toMatch(/configurar/i);
  });
});

describe('homologação Bem-Casado — estrutura + ficha', () => {
  it('Cenário 12 / Bem-Casado: ingredientes + embalagens + rendimento + tempo na revisão', () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet(matrizBemCasado());
    XLSX.utils.book_append_sheet(wb, sheet, 'Bem-Casado');
    const planilha = planilhaDeAba(wb, 'Bem-Casado', 'precificacao.xlsx');
    expect(planilha).not.toBeNull();

    const nomes = planilha!.linhas.map((l) =>
      String(l.Ingrediente ?? l.Embalagem ?? Object.values(l)[0] ?? ''),
    );
    expect(nomes.some((n) => /farinha/i.test(n))).toBe(true);
    expect(nomes.some((n) => /celofane/i.test(n))).toBe(true);
    expect(nomes.some((n) => /fita/i.test(n))).toBe(true);

    const secoes = planilha!.linhas.map((l) => l.__secaoFicha);
    expect(secoes.some((s) => s === 'embalagens')).toBe(true);

    const interpretacao = interpretarEstruturaReceitaDaMatriz(matrizBemCasado());
    const item: ItemImportacao = {
      id: 'bem-casado',
      nomeArquivo: 'precificacao.xlsx',
      nomeAba: 'Bem-Casado',
      nomeProdutoSugerido: 'Bem-Casado',
      origem: 'aba',
      planilha: planilha!,
      interpretacaoReceita: interpretacao,
    };

    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards, linhasOrfas } = construirFichasLote([item], {
      mapeamento,
      produtos: [],
      insumos: [
        { id: 'i1', nome: 'Farinha de Trigo' },
        { id: 'i2', nome: 'Açúcar Refinado' },
        { id: 'i3', nome: 'Ovos' },
        { id: 'i4', nome: 'Manteiga' },
        { id: 'i5', nome: 'Leite' },
        { id: 'i6', nome: 'Fermento' },
        { id: 'e1', nome: 'Papel Celofane' },
        { id: 'e2', nome: 'Fita de Cetim' },
      ],
    });

    expect(cards.length).toBe(1);
    const card = cards[0]!;
    expect(card.nomeProduto).toMatch(/bem.?casado/i);
    expect(card.quantidadeIngredientes).toBe(6);
    expect(card.quantidadeEmbalagens).toBe(2);
    expect(card.linhas.filter((l) => l.registro?.papelItem === 'embalagem')).toHaveLength(2);

    const papel = card.linhas.find((l) => /celofane/i.test(l.registro?.nomeInsumo ?? ''));
    const fita = card.linhas.find((l) => /fita/i.test(l.registro?.nomeInsumo ?? ''));
    expect(papel?.registro?.quantidade).toBe(60);
    expect(fita?.registro?.quantidade).toBe(6);

    const rend = rendimentoEfetivoParaCard(card.interpretacao!, card.rendimentoConfirmado);
    expect(rend.valor).toBe(60);
    expect(rend.modo).toBe('lote');
    expect(card.tempoPreparoConfirmado).toBe(120);

    const payload = payloadProdutoImportacaoFicha(card.nomeProduto, {
      rendimento: rend.valor,
      tempo_producao: card.tempoPreparoConfirmado,
    });
    expect(payload.tipo).toBe('receita');
    expect(payload.rendimento).toBe(60);
    expect(payload.tempo_producao).toBe(120);

    const t = montarTransparenciaFicha({
      nomeProduto: card.nomeProduto,
      qtdIngredientes: card.quantidadeIngredientes,
      qtdEmbalagens: card.quantidadeEmbalagens,
      rendimento: rend.valor,
      modoProducao: rend.modo,
      tempoMinutos: card.tempoPreparoConfirmado ?? null,
      interpretacao: card.interpretacao!,
    });
    expect(t.oQueSeraImportado.some((i) => i.rotulo.includes('2 embalagem'))).toBe(true);
    expect(t.oQueSeraImportado.some((i) => /120/.test(i.rotulo))).toBe(true);
  });

  it('planilhaDeMatriz não descarta bloco Embalagens após linha vazia', () => {
    const planilha = planilhaDeMatriz(matrizBemCasado(), 'teste.xlsx');
    expect(planilha).not.toBeNull();
    const textos = planilha!.linhas.flatMap((l) => Object.values(l));
    expect(textos.some((t) => /celofane/i.test(String(t)))).toBe(true);
    expect(textos.some((t) => /fita/i.test(String(t)))).toBe(true);
  });
});
