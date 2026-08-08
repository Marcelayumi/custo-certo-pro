/**
 * Cálculo puro do custo da mão de obra produtiva.
 * Usa apenas valor mensal de produção + jornada — nunca pró-labore.
 */
export function calcularCustoMinutoMaoDeObra(input: {
  valorMensalMaoDeObra: number;
  diasProducaoMes: number;
  horasProducaoDia: number;
}): {
  horasMensais: number;
  custoHora: number;
  custoMinuto: number;
} {
  const horasMensais = Math.max(0, input.diasProducaoMes) * Math.max(0, input.horasProducaoDia);
  const valor = Math.max(0, input.valorMensalMaoDeObra);
  const custoHora = horasMensais > 0 ? valor / horasMensais : 0;
  return {
    horasMensais,
    custoHora,
    custoMinuto: custoHora / 60,
  };
}

/** Custo de mão de obra de uma receita a partir do tempo de preparo. */
export function calcularCustoMaoDeObraReceita(input: {
  tempoPreparoMinutos: number;
  custoMinuto: number;
  rendimento?: number;
}): number {
  const rend = input.rendimento != null && input.rendimento > 0 ? input.rendimento : 1;
  if (input.tempoPreparoMinutos <= 0 || input.custoMinuto <= 0) return 0;
  return (input.tempoPreparoMinutos * input.custoMinuto) / rend;
}
