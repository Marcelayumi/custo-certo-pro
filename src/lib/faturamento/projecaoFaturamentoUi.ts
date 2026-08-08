export const ROTULO_MEDIA_DIA_UTIL = 'Média por dia útil decorrido';

export const SUBTITULO_MEDIA_DIA_UTIL =
  'Faturamento dividido pelos dias de funcionamento já transcorridos no mês.';

export const ROTULO_META_DIARIA_NECESSARIA = 'Meta diária necessária';

export const SUBTITULO_META_DIARIA_NECESSARIA =
  'Quanto você precisa vender por dia útil daqui para frente para atingir a meta.';

export const SUBTITULO_PROJECAO_MENSAL =
  'Estimativa se o ritmo atual se mantiver até o fim do mês.';

export const AVISO_PROJECAO_PRELIMINAR =
  'Projeção preliminar: poucos dias transcorridos no mês.';

export function textoDiasFuncionamentoDecorridos(
  diasUteisDecorridos: number,
  diasFuncionamentoMes: number,
): string {
  return `Baseado em ${diasUteisDecorridos} de ${diasFuncionamentoMes} dias de funcionamento decorridos.`;
}

export function isMesCorrente(mesReferencia: Date, agora: Date = new Date()): boolean {
  return (
    mesReferencia.getFullYear() === agora.getFullYear()
    && mesReferencia.getMonth() === agora.getMonth()
  );
}

export function exibirAvisoProjecaoPreliminar(
  mesReferencia: Date,
  diasUteisDecorridos: number,
  agora: Date = new Date(),
): boolean {
  return (
    isMesCorrente(mesReferencia, agora)
    && diasUteisDecorridos > 0
    && diasUteisDecorridos <= 3
  );
}
