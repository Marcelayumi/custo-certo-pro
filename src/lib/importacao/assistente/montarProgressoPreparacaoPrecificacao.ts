import type { ProdutoListItem } from '@/lib/api/productMappers';

/**
 * Progresso do onboarding pós-importação para precificação.
 * Fonte da verdade: dados já persistidos (configuração do negócio, custos, produtos).
 * Não usa estado local da sessão de importação.
 *
 * Mão de obra (salario_producao) e pró-labore (pro_labore) são campos independentes.
 */

export type IdConfigPreparacaoPrecificacao =
  | 'mao-obra'
  | 'custos-fixos'
  | 'pro-labore'
  | 'tempo-preparo';

export type ItemPreparacaoPrecificacao = {
  id: IdConfigPreparacaoPrecificacao;
  rotulo: string;
  rotuloConcluido: string;
  rotuloPendente: string;
  explicacao: string;
  concluido: boolean;
};

export type ProgressoPreparacaoPrecificacao = {
  itens: ItemPreparacaoPrecificacao[];
  concluidas: number;
  total: number;
  completo: boolean;
  /** Primeira pendente — orientação de CTA, sem bloquear. */
  proximaId: IdConfigPreparacaoPrecificacao | null;
};

export type InputProgressoPreparacaoPrecificacao = {
  /** Total mensal da equipe de produção (salario_producao). */
  salarioProducao: number;
  diasProducaoMes: number;
  horasProducaoDia: number;
  /** Retirada mensal dos proprietários (pro_labore). */
  proLabore: number;
  /** Soma dos custos fixos ativos (já persistidos). */
  totalCustosFixos: number;
  /** Quantidade de custos fixos ativos com valor > 0. */
  qtdCustosFixosAtivos: number;
  produtos: ProdutoListItem[];
};

/**
 * Mão de obra produtiva: valor + jornada.
 * Alinhado a `useMaoDeObraNegocio.configurada`.
 */
export function maoDeObraEstaConfigurada(input: {
  salarioProducao: number;
  diasProducaoMes: number;
  horasProducaoDia: number;
}): boolean {
  return input.diasProducaoMes > 0 && input.horasProducaoDia > 0 && input.salarioProducao > 0;
}

/** Pró-labore = retirada dos proprietários (campo independente). */
export function proLaboreEstaConfigurado(proLabore: number): boolean {
  return proLabore > 0;
}

/** Alinhado à ideia de custos cadastrados: há custo fixo ativo com valor. */
export function custosFixosEstaoConfigurados(input: {
  totalCustosFixos: number;
  qtdCustosFixosAtivos: number;
}): boolean {
  return input.qtdCustosFixosAtivos > 0 && input.totalCustosFixos > 0;
}

/**
 * Mesmo critério de `montarResumoPendenciasPrecificacao` / AssistenteTempoPreparo:
 * receitas vendáveis sem tempo_producao.
 */
export function tempoPreparoEstaConfigurado(produtos: ProdutoListItem[]): boolean {
  const precisamTempo = produtos.filter(
    (p) => p.tipo !== 'revenda' && p.tipo !== 'preparo' && (p.tempo_producao ?? 0) <= 0,
  );
  return precisamTempo.length === 0;
}

export function montarProgressoPreparacaoPrecificacao(
  input: InputProgressoPreparacaoPrecificacao,
): ProgressoPreparacaoPrecificacao {
  const maoObraOk = maoDeObraEstaConfigurada({
    salarioProducao: input.salarioProducao,
    diasProducaoMes: input.diasProducaoMes,
    horasProducaoDia: input.horasProducaoDia,
  });
  const custosOk = custosFixosEstaoConfigurados({
    totalCustosFixos: input.totalCustosFixos,
    qtdCustosFixosAtivos: input.qtdCustosFixosAtivos,
  });
  const proLaboreOk = proLaboreEstaConfigurado(input.proLabore);
  const tempoOk = tempoPreparoEstaConfigurado(input.produtos);

  const itens: ItemPreparacaoPrecificacao[] = [
    {
      id: 'mao-obra',
      rotulo: 'Mão de obra',
      rotuloConcluido: 'Mão de obra',
      rotuloPendente: 'Mão de obra',
      explicacao:
        'Informe quem participa da produção e quanto custa o tempo produtivo.',
      concluido: maoObraOk,
    },
    {
      id: 'custos-fixos',
      rotulo: 'Custos fixos',
      rotuloConcluido: 'Custos fixos',
      rotuloPendente: 'Custos fixos',
      explicacao:
        'Inclua aluguel, energia, internet e outros custos da operação. Você também pode fazer isso depois na tela de Custos.',
      concluido: custosOk,
    },
    {
      id: 'pro-labore',
      rotulo: 'Pró-labore',
      rotuloConcluido: 'Pró-labore',
      rotuloPendente: 'Pró-labore',
      explicacao:
        'Defina a remuneração mensal dos proprietários. Esse valor será usado para avaliar se o negócio consegue cobrir seus custos, remunerar os proprietários e ainda gerar resultado.',
      concluido: proLaboreOk,
    },
    {
      id: 'tempo-preparo',
      rotulo: 'Tempo de preparo',
      rotuloConcluido: 'Tempo de preparo',
      rotuloPendente: 'Tempo de preparo',
      explicacao: 'Influencia o cálculo da mão de obra e o preço sugerido.',
      concluido: tempoOk,
    },
  ];

  const concluidas = itens.filter((i) => i.concluido).length;
  const proxima = itens.find((i) => !i.concluido);

  return {
    itens,
    concluidas,
    total: itens.length,
    completo: concluidas === itens.length,
    proximaId: proxima?.id ?? null,
  };
}
