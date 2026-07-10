import { formatarMoeda } from '@/lib/formatters';

export type SemanticoMetaDiaria = 'positive' | 'attention' | 'neutral' | 'critical';

export type StatusMetaDiaria =
  | 'sem_meta'
  | 'sem_dias'
  | 'em_andamento'
  | 'meta_atingida'
  | 'meta_ultrapassada'
  | 'periodo_encerrado';

export type ResultadoMetaDiaria = {
  status: StatusMetaDiaria;
  titulo: string;
  valorPrincipal: number | null;
  metaRestante: number;
  metaDiariaNecessaria: number;
  diasRestantes: number;
  percentualAtingido: number;
  descricao: string;
  mensagem?: string;
  complemento?: string;
  semantico: SemanticoMetaDiaria;
  metaAtingida: boolean;
  ultrapassouMeta: boolean;
  valorUltrapassado: number;
};

export type MetaDiariaIndicador = {
  titulo: string;
  valor: number;
  descricao: string;
  mensagem?: string;
  semanticoMensagem?: SemanticoMetaDiaria;
  exibirDetalhesMes: boolean;
  metaAtingida: boolean;
};

export type EntradaMetaDiaria = {
  metaMensal: number;
  diasFuncionamento: number;
  faturamentoRealizado: number;
  diasUteisDecorridos: number;
  diasUteisRestantes: number;
  mediaDiaria?: number;
  mesReferencia: Date;
  agora?: Date;
};

export function isMesAtual(mesReferencia: Date, agora: Date = new Date()): boolean {
  return (
    mesReferencia.getFullYear() === agora.getFullYear() &&
    mesReferencia.getMonth() === agora.getMonth()
  );
}

export function rotuloDiasUteisRestantes(dias: number): string {
  if (dias === 1) return 'Resta 1 dia.';
  return `Restam ${dias} dias.`;
}

/**
 * Regra central: metaRestante = max(meta - faturamento, 0);
 * metaDiariaNecessaria = metaRestante / diasRestantes (quando houver dias restantes).
 */
export function calcularMetaDiaria(input: EntradaMetaDiaria): ResultadoMetaDiaria {
  const {
    metaMensal,
    diasFuncionamento,
    faturamentoRealizado,
    diasUteisDecorridos,
    diasUteisRestantes,
    mediaDiaria = 0,
    mesReferencia,
    agora = new Date(),
  } = input;

  const faturamento = Math.max(0, faturamentoRealizado);
  const metaRestante = Math.max(0, metaMensal - faturamento);
  const diasRestantes = Math.max(0, diasUteisRestantes);
  const percentualAtingido =
    metaMensal > 0 ? Math.max(0, (faturamento / metaMensal) * 100) : 0;
  const metaAtingida = metaMensal > 0 && faturamento >= metaMensal;
  const ultrapassouMeta = metaMensal > 0 && faturamento > metaMensal;
  const valorUltrapassado = ultrapassouMeta ? faturamento - metaMensal : 0;

  const baseParcial = {
    metaRestante,
    metaDiariaNecessaria: 0,
    diasRestantes,
    percentualAtingido,
    metaAtingida,
    ultrapassouMeta,
    valorUltrapassado,
  };

  if (metaMensal <= 0) {
    return {
      status: 'sem_meta',
      titulo: 'Meta de Hoje',
      valorPrincipal: null,
      descricao:
        'Configure uma meta mensal para acompanhar quanto precisa faturar por dia.',
      semantico: 'attention',
      ...baseParcial,
      metaAtingida: false,
      ultrapassouMeta: false,
      valorUltrapassado: 0,
    };
  }

  if (diasFuncionamento <= 0) {
    return {
      status: 'sem_dias',
      titulo: 'Meta de Hoje',
      valorPrincipal: null,
      descricao: 'Configure seus dias trabalhados para calcular a meta diária.',
      semantico: 'attention',
      ...baseParcial,
      metaAtingida: false,
      ultrapassouMeta: false,
      valorUltrapassado: 0,
    };
  }

  if (ultrapassouMeta) {
    return {
      status: 'meta_ultrapassada',
      titulo: 'Meta alcançada',
      valorPrincipal: percentualAtingido,
      descricao: 'Por dia trabalhado para atingir a meta.',
      mensagem: `Você ultrapassou sua meta mensal em ${formatarMoeda(valorUltrapassado)}.`,
      semantico: 'positive',
      ...baseParcial,
      metaDiariaNecessaria: 0,
    };
  }

  if (metaAtingida) {
    return {
      status: 'meta_atingida',
      titulo: 'Meta alcançada',
      valorPrincipal: 100,
      descricao: 'Por dia trabalhado para atingir a meta.',
      mensagem: 'Excelente! Sua meta mensal já foi atingida.',
      semantico: 'positive',
      ...baseParcial,
      percentualAtingido: 100,
      metaDiariaNecessaria: 0,
    };
  }

  const mesEncerrado = !isMesAtual(mesReferencia, agora);
  if (diasRestantes <= 0 || mesEncerrado) {
    return {
      status: 'periodo_encerrado',
      titulo: 'Meta de Hoje',
      valorPrincipal: null,
      descricao: 'Por dia trabalhado para atingir a meta.',
      mensagem: 'O período foi encerrado antes de atingir a meta.',
      semantico: 'attention',
      ...baseParcial,
      metaDiariaNecessaria: 0,
    };
  }

  const metaDiariaNecessaria = metaRestante / diasRestantes;

  let mensagem: string | undefined;
  let semantico: SemanticoMetaDiaria = 'neutral';

  if (mediaDiaria > 0) {
    if (mediaDiaria >= metaDiariaNecessaria) {
      mensagem = 'Excelente! Você está acima do ritmo necessário para atingir sua meta.';
      semantico = 'positive';
    } else {
      mensagem =
        'Seu faturamento diário está abaixo da média necessária para atingir a meta.';
      semantico = 'attention';
    }
  }

  if (diasRestantes <= 3 && semantico === 'neutral') {
    semantico = 'attention';
  }

  return {
    status: 'em_andamento',
    titulo: 'Meta de Hoje',
    valorPrincipal: metaDiariaNecessaria,
    descricao:
      'Valor médio necessário por dia trabalhado para atingir sua meta mensal.',
    mensagem,
    complemento: rotuloDiasUteisRestantes(diasRestantes),
    semantico,
    ...baseParcial,
    metaDiariaNecessaria,
  };
}

/** Compatível com telas que exibem indicador detalhado (ex.: Metas & Crescimento). */
export function calcularMetaDiariaIndicador(
  input: EntradaMetaDiaria,
): MetaDiariaIndicador | null {
  const resultado = calcularMetaDiaria(input);

  if (resultado.status === 'sem_meta' || resultado.status === 'sem_dias') {
    return null;
  }

  if (resultado.status === 'meta_atingida' || resultado.status === 'meta_ultrapassada') {
    return {
      titulo: resultado.titulo,
      valor: resultado.valorPrincipal ?? 100,
      descricao: resultado.descricao,
      mensagem: resultado.mensagem,
      semanticoMensagem: resultado.semantico,
      exibirDetalhesMes: true,
      metaAtingida: true,
    };
  }

  if (resultado.status === 'periodo_encerrado') {
    return {
      titulo: resultado.titulo,
      valor: 0,
      descricao: resultado.descricao,
      mensagem: resultado.mensagem,
      semanticoMensagem: resultado.semantico,
      exibirDetalhesMes: true,
      metaAtingida: false,
    };
  }

  const usarMetaRestante =
    isMesAtual(input.mesReferencia, input.agora) &&
    (input.faturamentoRealizado > 0 || input.diasUteisDecorridos > 1);

  return {
    titulo: usarMetaRestante ? 'Meta diária restante' : 'Meta diária necessária',
    valor: resultado.metaDiariaNecessaria,
    descricao: usarMetaRestante
      ? `Para atingir sua meta, você precisa faturar em média ${formatarMoeda(resultado.metaDiariaNecessaria)} por dia útil até o final do mês.`
      : 'Valor médio que você precisa faturar por dia útil para atingir sua meta mensal.',
    mensagem: resultado.mensagem,
    semanticoMensagem: resultado.semantico,
    exibirDetalhesMes: usarMetaRestante,
    metaAtingida: false,
  };
}
