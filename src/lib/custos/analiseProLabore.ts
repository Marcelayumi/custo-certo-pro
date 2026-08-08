export type ClassificacaoProLabore =
  | 'sustentavel'
  | 'atencao'
  | 'nao-recomendado'
  | 'dados-insuficientes';

export type AnaliseProLaboreInput = {
  proLabore: number;
  faturamento: number;
  custosFixos: number;
  custosVariaveis: number;
  dadosCarregados: boolean;
  custosCompletos: boolean;
};

export type AnaliseProLabore = {
  classificacao: ClassificacaoProLabore;
  rotulo: string;
  mensagem: string;
  motivoInsuficiencia?: string;
  resultadoAntesProLabore: number | null;
  percentualResultado: number | null;
  valorDisponivelAposRetirada: number | null;
  permiteSimulacao: boolean;
};

const arredondarPercentual = (valor: number) => Math.round(valor * 10) / 10;

function classificarPercentual(percentual: number): Pick<
  AnaliseProLabore,
  'classificacao' | 'rotulo' | 'mensagem'
> {
  if (percentual <= 30) {
    return {
      classificacao: 'sustentavel',
      rotulo: 'Sustentável',
      mensagem:
        'O valor retirado está dentro de uma faixa considerada saudável e ajuda a preservar o caixa do negócio.',
    };
  }

  if (percentual <= 50) {
    return {
      classificacao: 'atencao',
      rotulo: 'Atenção',
      mensagem:
        'Neste momento uma parcela significativa do resultado está sendo destinada ao Pró-labore. Vale acompanhar de perto.',
    };
  }

  if (percentual > 100) {
    return {
      classificacao: 'nao-recomendado',
      rotulo: 'Não recomendado',
      mensagem:
        'Na leitura atual, a operação cobre (ou quase cobre) os custos, mas ainda não cobre integralmente o pró-labore definido.',
    };
  }

  return {
    classificacao: 'nao-recomendado',
    rotulo: 'Não recomendado',
    mensagem:
      'O valor atual reduz a capacidade da empresa de formar caixa e investir. Considere reduzir temporariamente a retirada para preservar o crescimento.',
  };
}

function insuficiente(motivo: string, resultado: number | null = null): AnaliseProLabore {
  return {
    classificacao: 'dados-insuficientes',
    rotulo: 'Dados insuficientes',
    mensagem:
      'Assim que houver mais informações do período, o CustoCerto poderá orientar melhor sobre o Pró-labore.',
    motivoInsuficiencia: motivo,
    resultadoAntesProLabore: resultado,
    percentualResultado: null,
    valorDisponivelAposRetirada: null,
    permiteSimulacao: false,
  };
}

/**
 * Análise gerencial do pró-labore.
 *
 * O resultado usado como base é o valor disponível antes da retirada:
 * faturamento - custos fixos - custos variáveis.
 * O pró-labore não é descontado duas vezes.
 */
export function analisarProLabore(input: AnaliseProLaboreInput): AnaliseProLabore {
  if (!input.dadosCarregados) {
    return insuficiente('Estamos consolidando os dados financeiros do período.');
  }

  if (input.faturamento <= 0) {
    return insuficiente(
      'Quando houver faturamento no período, poderemos avaliar se a retirada está em um bom equilíbrio.',
    );
  }

  if (!input.custosCompletos) {
    return insuficiente(
      'Com os custos do período mais completos, a análise do Pró-labore fica mais confiável.',
    );
  }

  const resultadoAntesProLabore =
    input.faturamento - input.custosFixos - input.custosVariaveis;

  if (resultadoAntesProLabore <= 0) {
    return insuficiente(
      'O período ainda não gerou resultado positivo. Nesse cenário, o ideal é priorizar o caixa antes de definir uma retirada.',
      resultadoAntesProLabore,
    );
  }

  if (input.proLabore <= 0) {
    return insuficiente(
      'Informe o Pró-labore na tela de Custos para receber uma orientação personalizada.',
      resultadoAntesProLabore,
    );
  }

  const percentualResultado = arredondarPercentual(
    (input.proLabore / resultadoAntesProLabore) * 100,
  );
  const classificacao = classificarPercentual(percentualResultado);

  return {
    ...classificacao,
    resultadoAntesProLabore,
    percentualResultado,
    valorDisponivelAposRetirada: resultadoAntesProLabore - input.proLabore,
    permiteSimulacao: true,
  };
}

export function simularProLabore(
  analiseBase: AnaliseProLabore,
  valorDesejado: number,
): AnaliseProLabore | null {
  if (
    !analiseBase.permiteSimulacao ||
    analiseBase.resultadoAntesProLabore == null ||
    valorDesejado <= 0
  ) {
    return null;
  }

  const percentualResultado = arredondarPercentual(
    (valorDesejado / analiseBase.resultadoAntesProLabore) * 100,
  );
  const classificacao = classificarPercentual(percentualResultado);

  return {
    ...classificacao,
    resultadoAntesProLabore: analiseBase.resultadoAntesProLabore,
    percentualResultado,
    valorDisponivelAposRetirada: analiseBase.resultadoAntesProLabore - valorDesejado,
    permiteSimulacao: true,
  };
}
