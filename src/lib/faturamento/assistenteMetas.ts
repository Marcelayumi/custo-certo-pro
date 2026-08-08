import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import type { ResultadoMetaDiaria } from '@/lib/faturamento/metaDiaria';

export type SemanticoAssistenteMetas = 'positive' | 'attention' | 'critical' | 'neutral';

export type OrientacaoAssistenteMetas = {
  texto: string;
  semantico: SemanticoAssistenteMetas;
};

export type ResumoAssistenteMetas = {
  semantico: SemanticoAssistenteMetas;
  titulo: string;
  mensagemPrincipal: string;
  orientacoes: OrientacaoAssistenteMetas[];
};

export type ClassificacaoProjecao =
  | 'sem-meta'
  | 'sem-dados'
  | 'muito-abaixo'
  | 'abaixo'
  | 'proximo'
  | 'meta-atingida'
  | 'excelente';

export type EntradaClassificacaoProjecao = {
  projecaoMensal: number;
  metaMensal: number;
  faturamentoRealizado?: number;
  temLancamentos?: boolean;
  mesEncerrado?: boolean;
};

export type EntradaAssistenteMetas = {
  metaMensal: number;
  faturamentoRealizado: number;
  projecaoMensal: number;
  diasUteisDecorridos: number;
  diasFuncionamento: number;
  resultadoMetaDiaria: ResultadoMetaDiaria;
  mesSincronizado: boolean;
  temLancamentos: boolean;
};

export function classificarProjecao(input: EntradaClassificacaoProjecao): ClassificacaoProjecao {
  const {
    projecaoMensal,
    metaMensal,
    faturamentoRealizado = 0,
    temLancamentos = true,
    mesEncerrado = false,
  } = input;

  if (metaMensal <= 0) return 'sem-meta';
  if (!temLancamentos) return 'sem-dados';

  const base = mesEncerrado ? faturamentoRealizado : Math.max(projecaoMensal, faturamentoRealizado);

  if (faturamentoRealizado >= metaMensal * 1.05 || (!mesEncerrado && projecaoMensal >= metaMensal * 1.05)) {
    return 'excelente';
  }
  if (faturamentoRealizado >= metaMensal || (!mesEncerrado && projecaoMensal >= metaMensal)) {
    return 'meta-atingida';
  }
  if (base >= metaMensal * 0.85) return 'proximo';
  if (base >= metaMensal * 0.7) return 'abaixo';
  return 'muito-abaixo';
}

export function rotuloClassificacaoProjecao(classificacao: ClassificacaoProjecao): string {
  switch (classificacao) {
    case 'excelente':
      return 'Excelente desempenho';
    case 'meta-atingida':
      return 'Meta atingida';
    case 'proximo':
      return 'Próximo da meta';
    case 'abaixo':
      return 'Abaixo da meta';
    case 'muito-abaixo':
      return 'Muito abaixo da meta';
    case 'sem-dados':
      return 'Sem dados para projetar';
    default:
      return 'Sem meta configurada';
  }
}

export function semanticoClassificacaoProjecao(
  classificacao: ClassificacaoProjecao,
): SemanticoAssistenteMetas {
  switch (classificacao) {
    case 'excelente':
    case 'meta-atingida':
      return 'positive';
    case 'proximo':
    case 'abaixo':
      return 'attention';
    case 'muito-abaixo':
      return 'critical';
    case 'sem-meta':
    case 'sem-dados':
    default:
      return 'neutral';
  }
}

/**
 * Semântico da barra alinhado à classificação da projeção / Assistente.
 * Assim a barra não contradiz “excelente” ou “no ritmo” quando o % atual
 * ainda está baixo no começo do mês.
 */
export function semanticoBarraMeta(
  percentual: number,
  classificacao?: ClassificacaoProjecao,
): SemanticoAssistenteMetas {
  if (classificacao) {
    return semanticoClassificacaoProjecao(classificacao);
  }
  if (percentual >= 100) return 'positive';
  if (percentual >= 50) return 'attention';
  return 'critical';
}

export function mesEncerradoPorDiasRestantes(resultado: ResultadoMetaDiaria): boolean {
  return (
    resultado.status === 'periodo_encerrado' ||
    (resultado.diasRestantes <= 0 &&
      resultado.status !== 'sem_meta' &&
      resultado.status !== 'sem_dias')
  );
}

export function construirAssistenteMetas(input: EntradaAssistenteMetas): ResumoAssistenteMetas | null {
  const {
    metaMensal,
    faturamentoRealizado,
    projecaoMensal,
    diasUteisDecorridos,
    diasFuncionamento,
    resultadoMetaDiaria,
    mesSincronizado,
    temLancamentos,
  } = input;

  if (!mesSincronizado) return null;

  if (metaMensal <= 0) {
    return {
      semantico: 'neutral',
      titulo: 'Assistente Inteligente',
      mensagemPrincipal:
        'Nenhuma meta foi definida para este mês.\n\nDefina uma meta para começar a acompanhar sua evolução.',
      orientacoes: [],
    };
  }

  const percentualAtingido =
    metaMensal > 0 ? Math.max(0, (faturamentoRealizado / metaMensal) * 100) : 0;
  const mesEncerrado = mesEncerradoPorDiasRestantes(resultadoMetaDiaria);

  // Mês encerrado: só resumo final, sem meta diária nem recuperação
  if (mesEncerrado && resultadoMetaDiaria.status !== 'meta_atingida' && resultadoMetaDiaria.status !== 'meta_ultrapassada') {
    const atingiu = faturamentoRealizado >= metaMensal;
    const orientacoes: OrientacaoAssistenteMetas[] = [
      {
        texto: `Você faturou ${formatarMoeda(faturamentoRealizado)} de uma meta de ${formatarMoeda(metaMensal)} (${formatarPorcentagem(percentualAtingido)} atingido).`,
        semantico: atingiu ? 'positive' : 'critical',
      },
    ];
    return {
      semantico: atingiu ? 'positive' : 'critical',
      titulo: 'Assistente Inteligente',
      mensagemPrincipal:
        'Este mês foi finalizado e não existem mais dias úteis para atingir a meta.',
      orientacoes,
    };
  }

  if (
    resultadoMetaDiaria.status === 'meta_atingida' ||
    resultadoMetaDiaria.status === 'meta_ultrapassada'
  ) {
    const orientacoes: OrientacaoAssistenteMetas[] = [];
    if (resultadoMetaDiaria.ultrapassouMeta && resultadoMetaDiaria.valorUltrapassado > 0) {
      orientacoes.push({
        texto: `Você já ultrapassou a meta em ${formatarMoeda(resultadoMetaDiaria.valorUltrapassado)}.`,
        semantico: 'positive',
      });
    } else {
      orientacoes.push({
        texto: `Você faturou ${formatarMoeda(faturamentoRealizado)} de uma meta de ${formatarMoeda(metaMensal)}.`,
        semantico: 'positive',
      });
    }
    return {
      semantico: 'positive',
      titulo: 'Assistente Inteligente',
      mensagemPrincipal: 'Excelente! Você já atingiu sua meta deste mês.',
      orientacoes,
    };
  }

  // Sem lançamentos: não inventar ritmo / projeção / "abaixo do esperado"
  if (!temLancamentos || faturamentoRealizado <= 0) {
    const metaDiaria = resultadoMetaDiaria.metaDiariaNecessaria;
    const orientacoes: OrientacaoAssistenteMetas[] = [
      {
        texto:
          'A projeção será calculada automaticamente após o primeiro faturamento registrado.',
        semantico: 'neutral',
      },
    ];
    if (metaDiaria > 0 && resultadoMetaDiaria.diasRestantes > 0) {
      orientacoes.push({
        texto: `Daqui para frente você precisa faturar aproximadamente ${formatarMoeda(metaDiaria)} por dia útil para atingir a meta.`,
        semantico: 'attention',
      });
    }
    return {
      semantico: 'neutral',
      titulo: 'Assistente Inteligente',
      mensagemPrincipal:
        'Registre o primeiro faturamento do mês para o CustoCerto acompanhar sua evolução automaticamente.',
      orientacoes,
    };
  }

  const classificacao = classificarProjecao({
    projecaoMensal,
    metaMensal,
    faturamentoRealizado,
    temLancamentos: true,
    mesEncerrado: false,
  });
  const falta = Math.max(0, metaMensal - faturamentoRealizado);
  const metaDiaria = resultadoMetaDiaria.metaDiariaNecessaria;
  const diasRestantes = resultadoMetaDiaria.diasRestantes;
  const orientacoes: OrientacaoAssistenteMetas[] = [];

  if (metaDiaria > 0 && diasRestantes > 0) {
    orientacoes.push({
      texto: `Daqui para frente você precisa faturar aproximadamente ${formatarMoeda(metaDiaria)} por dia útil para permanecer no ritmo da sua meta.`,
      semantico: classificacao === 'excelente' || classificacao === 'meta-atingida' ? 'positive' : 'attention',
    });
  }

  if (diasUteisDecorridos > 0 && diasFuncionamento > 0) {
    const progressoEsperado = (diasUteisDecorridos / diasFuncionamento) * 100;
    const progressoAtual = (faturamentoRealizado / metaMensal) * 100;
    const diferencaPontos = progressoEsperado - progressoAtual;
    if (diferencaPontos >= 5) {
      orientacoes.push({
        texto: `Você está ${formatarPorcentagem(diferencaPontos)} abaixo do esperado para este período do mês.`,
        semantico: classificacao === 'muito-abaixo' ? 'critical' : 'attention',
      });
    } else if (diferencaPontos <= -5) {
      orientacoes.push({
        texto: `Você está ${formatarPorcentagem(Math.abs(diferencaPontos))} acima do esperado para este período do mês.`,
        semantico: 'positive',
      });
    }
  }

  if (projecaoMensal > 0) {
    orientacoes.push({
      texto: `Se mantiver esse ritmo, terminará o mês com aproximadamente ${formatarMoeda(projecaoMensal)}.`,
      semantico: semanticoClassificacaoProjecao(classificacao),
    });
  }

  if (falta > 0 && classificacao !== 'excelente' && classificacao !== 'meta-atingida') {
    orientacoes.push({
      texto: `Faltam ${formatarMoeda(falta)} para atingir sua meta.`,
      semantico: 'attention',
    });
  }

  if (classificacao === 'excelente' || classificacao === 'meta-atingida') {
    return {
      semantico: 'positive',
      titulo: 'Assistente Inteligente',
      mensagemPrincipal:
        'Excelente! Você está no ritmo esperado para atingir sua meta deste mês.',
      orientacoes: orientacoes.slice(0, 3),
    };
  }

  return {
    semantico:
      classificacao === 'proximo'
        ? 'attention'
        : classificacao === 'muito-abaixo'
          ? 'critical'
          : 'attention',
    titulo: 'Assistente Inteligente',
    mensagemPrincipal:
      classificacao === 'proximo'
        ? 'Você está perto da meta — mantenha o ritmo e acompanhe a meta diária necessária.'
        : 'Você está abaixo do ritmo da meta. Ajuste o faturamento diário para recuperar o caminho.',
    orientacoes: orientacoes.slice(0, 3),
  };
}
