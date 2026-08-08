/**
 * Análise gerencial mensal: custos/despesas + pró-labore.
 *
 * Pró-labore NÃO entra no custo/minuto, ficha técnica nem rateio por produto.
 * Serve para responder: o negócio cobre a operação e a retirada dos proprietários?
 */

export type CoberturaSustentabilidade =
  | 'pro-labore-nao-configurado'
  | 'dados-parciais'
  | 'nao-cobre-custos'
  | 'cobre-custos-nao-pro-labore'
  | 'cobre-custos-e-pro-labore';

export type EntradaSustentabilidadeMensal = {
  /** Faturamento realizado ou projeção usada na leitura. */
  faturamento: number;
  custosFixos: number;
  custosVariaveis: number;
  proLabore: number;
  /** true quando há base mínima de custos para a leitura (ex.: fixos ou variáveis). */
  custosDisponiveis: boolean;
};

export type SustentabilidadeMensal = {
  custosDespesas: number;
  /** Remuneração mensal dos proprietários (0 se não configurado). */
  proLabore: number;
  /** custos/despesas + pró-labore (visão gerencial, não é “custo fixo”). */
  necessidadeMensal: number;
  resultadoAntesProLabore: number;
  /** Faturamento − custos − pró-labore. */
  resultadoAposProLabore: number;
  cobertura: CoberturaSustentabilidade;
  mensagem: string;
};

export function calcularSustentabilidadeMensal(
  input: EntradaSustentabilidadeMensal,
): SustentabilidadeMensal {
  const custosDespesas =
    Math.max(0, input.custosFixos) + Math.max(0, input.custosVariaveis);
  const proLabore = Math.max(0, input.proLabore);
  const faturamento = Math.max(0, input.faturamento);
  const necessidadeMensal = custosDespesas + proLabore;
  const resultadoAntesProLabore = faturamento - custosDespesas;
  const resultadoAposProLabore = resultadoAntesProLabore - proLabore;

  if (!input.custosDisponiveis) {
    return {
      custosDespesas,
      proLabore,
      necessidadeMensal,
      resultadoAntesProLabore,
      resultadoAposProLabore,
      cobertura: 'dados-parciais',
      mensagem:
        'Com os custos do período cadastrados, o CustoCerto poderá avaliar se a operação cobre a retirada dos proprietários.',
    };
  }

  if (proLabore <= 0) {
    return {
      custosDespesas,
      proLabore: 0,
      necessidadeMensal: custosDespesas,
      resultadoAntesProLabore,
      resultadoAposProLabore: resultadoAntesProLabore,
      cobertura: 'pro-labore-nao-configurado',
      mensagem:
        'Defina o pró-labore na tela de Custos para avaliar se o negócio remunera os proprietários além de cobrir a operação.',
    };
  }

  if (resultadoAntesProLabore < 0) {
    return {
      custosDespesas,
      proLabore,
      necessidadeMensal,
      resultadoAntesProLabore,
      resultadoAposProLabore,
      cobertura: 'nao-cobre-custos',
      mensagem:
        'Na leitura atual, a operação ainda não cobre integralmente os custos/despesas. O pró-labore definido também não está coberto.',
    };
  }

  if (resultadoAposProLabore < 0) {
    return {
      custosDespesas,
      proLabore,
      necessidadeMensal,
      resultadoAntesProLabore,
      resultadoAposProLabore,
      cobertura: 'cobre-custos-nao-pro-labore',
      mensagem:
        'Na projeção/leitura atual, a operação cobre os custos, mas ainda não cobre integralmente o pró-labore definido.',
    };
  }

  return {
    custosDespesas,
    proLabore,
    necessidadeMensal,
    resultadoAntesProLabore,
    resultadoAposProLabore,
    cobertura: 'cobre-custos-e-pro-labore',
    mensagem:
      resultadoAposProLabore > 0
        ? 'Na leitura atual, o negócio cobre custos e pró-labore e ainda apresenta resultado positivo.'
        : 'Na leitura atual, o negócio cobre custos e pró-labore sem sobra adicional.',
  };
}
