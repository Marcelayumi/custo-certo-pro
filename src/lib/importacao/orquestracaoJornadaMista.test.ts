import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import {
  construirFichasLote,
  sugerirMapeamentoLoteFichas,
  type ItemImportacao,
} from '@/lib/importacao/lote';
import { planilhaDeAba } from '@/lib/importacao/lote/lerFontesImportacao';
import {
  contarInsumosImportadosNasLinhas,
  deveExibirRevisaoFichasLote,
  deveMostrarResumoFinalImportacao,
  deveMostrarTransicaoInsumosParaFichas,
  estimarQuantidadeFichasNoStash,
  mapeamentoStashEstaPreenchido,
  mensagemToastPosImportacaoInsumos,
  montarMensagemTransicaoInsumosParaFichas,
  resolverMapeamentoParaRetomadaFichas,
  temFichasPendentesNoStash,
  type StashFichasPausadas,
} from '@/lib/importacao/orquestracaoJornadaMista';

function itemFicha(
  nomeProduto: string,
  linhasDados: (string | number)[][],
): ItemImportacao {
  const nomeAba = nomeProduto;
  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ['Ingrediente', 'Quantidade', 'Unidade'],
    ...linhasDados,
  ]);
  XLSX.utils.book_append_sheet(wb, sheet, nomeAba);
  const planilha = planilhaDeAba(wb, nomeAba, 'mista.xlsx')!;
  return {
    id: `item-${nomeProduto}`,
    nomeArquivo: 'mista.xlsx',
    nomeAba,
    nomeProdutoSugerido: nomeProduto,
    origem: 'aba',
    planilha,
  };
}

function stashVazioParcial(itens: ItemImportacao[]): StashFichasPausadas {
  return {
    itensLote: itens,
    cardsFicha: [],
    mapeamento: {},
    cabecalhosLote: [],
    correcoes: [],
    catalogosDetectados: [],
  };
}

describe('orquestração jornada mista — continuidade insumos → fichas', () => {
  it('Cenário D/principal: após insumos com stash de 5 fichas, NÃO encerra importação', () => {
    const itens = [
      itemFicha('Bolo', [['Farinha', 400, 'g']]),
      itemFicha('Torta', [['Açúcar', 200, 'g']]),
      itemFicha('Pao', [['Farinha', 500, 'g']]),
      itemFicha('Cookie', [['Manteiga', 100, 'g']]),
      itemFicha('Brownie', [['Chocolate', 150, 'g']]),
    ];
    const stash = stashVazioParcial(itens);

    expect(temFichasPendentesNoStash(stash)).toBe(true);
    expect(deveMostrarTransicaoInsumosParaFichas(stash)).toBe(true);
    expect(deveMostrarResumoFinalImportacao(stash)).toBe(false);
    expect(estimarQuantidadeFichasNoStash(stash)).toBe(5);
    expect(mensagemToastPosImportacaoInsumos({ temFichasPendentes: true })).toMatch(
      /fichas técnicas/i,
    );
  });

  it('Cenário A/E: sem fichas no stash → resumo final', () => {
    expect(deveMostrarResumoFinalImportacao(null)).toBe(true);
    expect(deveMostrarTransicaoInsumosParaFichas(null)).toBe(false);
    expect(mensagemToastPosImportacaoInsumos({ temFichasPendentes: false })).toBe(
      'Importação concluída',
    );
  });

  it('Cenário C: ingredientes + fichas → transição intermediária', () => {
    const stash = stashVazioParcial([itemFicha('Bolo', [['Farinha', 400, 'g']])]);
    expect(deveMostrarTransicaoInsumosParaFichas(stash)).toBe(true);
    expect(deveMostrarResumoFinalImportacao(stash)).toBe(false);
  });

  it('mensagem de transição diferencia conclusão de etapa vs importação', () => {
    const msg = montarMensagemTransicaoInsumosParaFichas({
      qtdIngredientes: 15,
      qtdEmbalagens: 6,
      qtdFichas: 5,
    });
    expect(msg.titulo).toBe('Ingredientes e embalagens concluídos');
    expect(msg.corpo).toMatch(/15 ingredientes/);
    expect(msg.corpo).toMatch(/6 embalagens/);
    expect(msg.corpo).toMatch(/5 fichas técnicas/);
    expect(msg.corpo).not.toMatch(/Importação concluída/i);
    expect(msg.corpo).not.toMatch(/precificação/i);
    expect(msg.cta).toBe('Continuar para as fichas técnicas');
  });

  it('conta ingredientes e embalagens das linhas importáveis', () => {
    const contagem = contarInsumosImportadosNasLinhas([
      {
        status: 'ok',
        preparadoNaImportacao: true,
        registro: { categoria: 'ingrediente' },
      },
      {
        status: 'ok',
        preparadoNaImportacao: true,
        registro: { categoria: 'embalagem' },
      },
      {
        status: 'ok',
        preparadoNaImportacao: false,
        registro: { categoria: 'ingrediente' },
      },
      {
        status: 'duplicado',
        decisaoDuplicado: 'atualizar',
        registro: { categoria: 'ingrediente' },
      },
    ]);
    expect(contagem).toEqual({ ingredientes: 2, embalagens: 1 });
  });

  it('retomada sugere mapeamento quando stash veio vazio (fluxo misto)', () => {
    const stash = stashVazioParcial([
      itemFicha('Bolo', [
        ['Farinha de Trigo', 400, 'g'],
        ['Açúcar', 200, 'g'],
      ]),
    ]);
    expect(mapeamentoStashEstaPreenchido(stash.mapeamento)).toBe(false);
    const resolvido = resolverMapeamentoParaRetomadaFichas(stash);
    expect(resolvido.mapeamentoJaExistia).toBe(false);
    expect(mapeamentoStashEstaPreenchido(resolvido.mapeamento)).toBe(true);
    expect(resolvido.cabecalhosLote.length).toBeGreaterThan(0);
  });

  it('retomada preserva mapeamento já existente (fluxo pausar fichas)', () => {
    const item = itemFicha('Bolo', [['Farinha', 400, 'g']]);
    const { mapeamento, cabecalhosUniao } = sugerirMapeamentoLoteFichas([item]);
    const stash: StashFichasPausadas = {
      ...stashVazioParcial([item]),
      mapeamento,
      cabecalhosLote: cabecalhosUniao,
    };
    const resolvido = resolverMapeamentoParaRetomadaFichas(stash);
    expect(resolvido.mapeamentoJaExistia).toBe(true);
    expect(resolvido.mapeamento).toEqual(mapeamento);
  });

  it('refetch + rematch: ingredientes recém-importados resolvem pendências das fichas', () => {
    const item = itemFicha('Bolo', [
      ['Farinha de Trigo', 400, 'g'],
      ['Açúcar Refinado', 200, 'g'],
    ]);
    const stash = stashVazioParcial([item]);
    const { mapeamento } = resolverMapeamentoParaRetomadaFichas(stash);

    const { cards: antes } = construirFichasLote(stash.itensLote, {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [],
    });
    expect(
      antes[0].pendencias.filter((p) => p.tipo === 'insumo-inexistente').length,
    ).toBe(2);

    const { cards: depois } = construirFichasLote(
      stash.itensLote,
      {
        mapeamento,
        produtos: [{ id: 'p1', nome: 'Bolo' }],
        insumos: [
          { id: 'i1', nome: 'Farinha de Trigo' },
          { id: 'i2', nome: 'Açúcar Refinado' },
        ],
      },
      antes,
    );
    expect(
      depois[0].pendencias.filter((p) => p.tipo === 'insumo-inexistente').length,
    ).toBe(0);
  });

  it('Cenário F: stash null (continuar fichas sem importar base) → não força transição', () => {
    expect(deveMostrarTransicaoInsumosParaFichas(null)).toBe(false);
    expect(deveMostrarResumoFinalImportacao(null)).toBe(true);
  });

  it('regressão revisão vazia: com itensLote de fichas, NÃO usa tabela unitária', () => {
    // Simula estado híbrido pós-insumos: modoLote false, mas fichas ainda em itensLote
    expect(
      deveExibirRevisaoFichasLote({
        modoLoteFichas: false,
        tipoId: 'fichas',
        qtdItensLote: 5,
        fluxoLoteElegivel: true,
      }),
    ).toBe(true);

    expect(
      deveExibirRevisaoFichasLote({
        modoLoteFichas: false,
        tipoId: 'insumos',
        qtdItensLote: 5,
        fluxoLoteElegivel: true,
      }),
    ).toBe(false);

    expect(
      deveExibirRevisaoFichasLote({
        modoLoteFichas: false,
        tipoId: 'fichas',
        qtdItensLote: 0,
        fluxoLoteElegivel: false,
      }),
    ).toBe(false);

    expect(
      deveExibirRevisaoFichasLote({
        modoLoteFichas: true,
        tipoId: 'fichas',
        qtdItensLote: 0,
        fluxoLoteElegivel: false,
      }),
    ).toBe(true);
  });
});
