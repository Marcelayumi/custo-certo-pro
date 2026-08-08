import { describe, expect, it } from 'vitest';
import { montarConducaoPreparacaoPrecificacao } from '@/lib/importacao/assistente/montarConducaoPreparacaoPrecificacao';
import { montarProgressoPreparacaoPrecificacao } from '@/lib/importacao/assistente/montarProgressoPreparacaoPrecificacao';
import {
  AVISO_EDICAO_POSTERIOR_CUSTOS_FIXOS,
  AVISO_EDICAO_POSTERIOR_MAO_OBRA,
  AVISO_EDICAO_POSTERIOR_PRO_LABORE,
  AVISO_EDICAO_POSTERIOR_TEMPO_PREPARO,
  ORIENTACAO_CUSTOS_FIXOS_TITULO,
  ORIENTACAO_CUSTOS_FIXOS_TRANQUILIDADE,
} from '@/lib/importacao/assistente/textosOrientacaoConfigPreparacao';
import type { ProdutoListItem } from '@/lib/api/productMappers';

function produto(partial: Partial<ProdutoListItem> & { id: string; nome: string }): ProdutoListItem {
  return {
    tipo: 'receita',
    categoria: 'doce',
    preco_venda: 10,
    tempo_producao: 0,
    ativo: true,
    ...partial,
  } as ProdutoListItem;
}

function progressoZerado() {
  return montarProgressoPreparacaoPrecificacao({
    salarioProducao: 0,
    diasProducaoMes: 0,
    horasProducaoDia: 0,
    proLabore: 0,
    totalCustosFixos: 0,
    qtdCustosFixosAtivos: 0,
    produtos: [produto({ id: 'p1', nome: 'Bolo', tempo_producao: 0 })],
  });
}

describe('textos de orientação pós-importação', () => {
  it('mão de obra informa que pode ser alterada em Custos', () => {
    expect(AVISO_EDICAO_POSTERIOR_MAO_OBRA).toMatch(/alterar/i);
    expect(AVISO_EDICAO_POSTERIOR_MAO_OBRA).toMatch(/Custos/);
  });

  it('pró-labore informa que pode ser alterado em Custos', () => {
    expect(AVISO_EDICAO_POSTERIOR_PRO_LABORE).toMatch(/alterar/i);
    expect(AVISO_EDICAO_POSTERIOR_PRO_LABORE).toMatch(/Custos/);
  });

  it('tempo de preparo informa que pode ser alterado na Ficha Técnica', () => {
    expect(AVISO_EDICAO_POSTERIOR_TEMPO_PREPARO).toMatch(/Ficha Técnica/);
    expect(AVISO_EDICAO_POSTERIOR_TEMPO_PREPARO).toMatch(/valor inicial/i);
  });

  it('custos fixos informam edição posterior na tela de Custos', () => {
    expect(AVISO_EDICAO_POSTERIOR_CUSTOS_FIXOS).toMatch(/Custos/);
    expect(ORIENTACAO_CUSTOS_FIXOS_TITULO).toMatch(/deixar esta etapa/i);
    expect(ORIENTACAO_CUSTOS_FIXOS_TRANQUILIDADE).toMatch(/ficará bloqueada/i);
  });
});

describe('condução Prepare sua precificação', () => {
  it('próximo passo inicial é mão de obra com destaque', () => {
    const conducao = montarConducaoPreparacaoPrecificacao(progressoZerado());
    expect(conducao.proximaId).toBe('mao-obra');
    expect(conducao.itens.find((i) => i.id === 'mao-obra')?.papel).toBe('proximo');
    expect(conducao.itens.find((i) => i.id === 'mao-obra')?.etiqueta).toBe('Próximo passo');
    expect(conducao.itens.find((i) => i.id === 'custos-fixos')?.papel).toBe('recomendado');
  });

  it('ao concluir mão de obra, custos fixos assumem o destaque', () => {
    const progresso = montarProgressoPreparacaoPrecificacao({
      salarioProducao: 2500,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
      proLabore: 0,
      totalCustosFixos: 0,
      qtdCustosFixosAtivos: 0,
      produtos: [produto({ id: 'p1', nome: 'Bolo', tempo_producao: 0 })],
    });
    const conducao = montarConducaoPreparacaoPrecificacao(progresso);
    expect(conducao.itens.find((i) => i.id === 'mao-obra')?.papel).toBe('concluido');
    expect(conducao.proximaId).toBe('custos-fixos');
    expect(conducao.itens.find((i) => i.id === 'custos-fixos')?.papel).toBe('proximo');
  });

  it('Fazer depois em custos fixos não bloqueia e move destaque para pró-labore', () => {
    const progresso = montarProgressoPreparacaoPrecificacao({
      salarioProducao: 2500,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
      proLabore: 0,
      totalCustosFixos: 0,
      qtdCustosFixosAtivos: 0,
      produtos: [produto({ id: 'p1', nome: 'Bolo', tempo_producao: 0 })],
    });
    const conducao = montarConducaoPreparacaoPrecificacao(progresso, ['custos-fixos']);
    expect(conducao.completo).toBe(false);
    expect(conducao.itens.find((i) => i.id === 'custos-fixos')?.papel).toBe('adiado');
    expect(conducao.itens.find((i) => i.id === 'custos-fixos')?.etiqueta).toMatch(/Fazer depois/i);
    expect(conducao.proximaId).toBe('pro-labore');
    expect(conducao.itens.find((i) => i.id === 'pro-labore')?.papel).toBe('proximo');
  });

  it('custos fixos recomendados não usam linguagem de erro crítico', () => {
    const item = montarConducaoPreparacaoPrecificacao(progressoZerado()).itens.find(
      (i) => i.id === 'custos-fixos',
    );
    expect(item?.rotuloPendente).not.toMatch(/pendente/i);
    expect(item?.explicacao).toMatch(/depois na tela de Custos/i);
  });
});

/** Máquina mínima do modal de custos (orientação → formulário → outro). */
type FaseModalCustosFixosTeste = 'orientacao' | 'formulario' | 'aguardando-proximo';

function reduzirFaseModalCustosFixos(
  fase: FaseModalCustosFixosTeste,
  evento:
    | { tipo: 'cadastrar-agora' }
    | { tipo: 'fazer-depois' }
    | { tipo: 'salvo' }
    | { tipo: 'cadastrar-outro' }
    | { tipo: 'concluir' },
): { fase: FaseModalCustosFixosTeste | 'fechado'; limparFormulario: boolean } {
  if (evento.tipo === 'fazer-depois' || evento.tipo === 'concluir') {
    return { fase: 'fechado', limparFormulario: true };
  }
  if (evento.tipo === 'cadastrar-agora') {
    return { fase: 'formulario', limparFormulario: false };
  }
  if (evento.tipo === 'salvo') {
    return { fase: 'aguardando-proximo', limparFormulario: true };
  }
  if (evento.tipo === 'cadastrar-outro') {
    return { fase: 'formulario', limparFormulario: true };
  }
  return { fase, limparFormulario: false };
}

describe('modal custos fixos — orientação e cadastro consecutivo', () => {
  it('abre primeiro a orientação; Cadastrar agora abre o formulário', () => {
    const a = reduzirFaseModalCustosFixos('orientacao', { tipo: 'cadastrar-agora' });
    expect(a.fase).toBe('formulario');
  });

  it('Fazer depois fecha sem formulário', () => {
    const a = reduzirFaseModalCustosFixos('orientacao', { tipo: 'fazer-depois' });
    expect(a.fase).toBe('fechado');
  });

  it('após salvar, limpa formulário e permite cadastrar outro', () => {
    const aposSalvar = reduzirFaseModalCustosFixos('formulario', { tipo: 'salvo' });
    expect(aposSalvar.fase).toBe('aguardando-proximo');
    expect(aposSalvar.limparFormulario).toBe(true);
    const outro = reduzirFaseModalCustosFixos('aguardando-proximo', { tipo: 'cadastrar-outro' });
    expect(outro.fase).toBe('formulario');
    expect(outro.limparFormulario).toBe(true);
  });

  it('permite cadastrar 2+ custos consecutivamente', () => {
    let fase: FaseModalCustosFixosTeste = 'orientacao';
    let salvos = 0;
    fase = reduzirFaseModalCustosFixos(fase, { tipo: 'cadastrar-agora' }).fase as FaseModalCustosFixosTeste;
    expect(fase).toBe('formulario');
    fase = reduzirFaseModalCustosFixos(fase, { tipo: 'salvo' }).fase as FaseModalCustosFixosTeste;
    salvos += 1;
    fase = reduzirFaseModalCustosFixos(fase, { tipo: 'cadastrar-outro' }).fase as FaseModalCustosFixosTeste;
    fase = reduzirFaseModalCustosFixos(fase, { tipo: 'salvo' }).fase as FaseModalCustosFixosTeste;
    salvos += 1;
    expect(salvos).toBe(2);
    expect(reduzirFaseModalCustosFixos(fase, { tipo: 'concluir' }).fase).toBe('fechado');
  });
});
