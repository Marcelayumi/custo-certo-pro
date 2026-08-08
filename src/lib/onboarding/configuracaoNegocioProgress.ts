import { temPrecificacaoRealizada } from '@/lib/dashboard/onboardingDashboard';
import type { ProdutoListItem } from '@/lib/api/productMappers';

export type EtapaConfiguracaoNegocioId = 'custos' | 'mao_obra' | 'precificacao' | 'metas';

export type EtapaConfiguracaoNegocio = {
  id: EtapaConfiguracaoNegocioId;
  rotulo: string;
  concluido: boolean;
};

export type ProximaEtapaConfiguracao =
  | { tipo: 'navegar'; rotulo: string; rota: string }
  | { tipo: 'scroll-mao-obra'; rotulo: string }
  | { tipo: 'scroll-produtos'; rotulo: string }
  | null;

export type ProgressoConfiguracaoNegocio = {
  etapas: EtapaConfiguracaoNegocio[];
  proximaEtapa: ProximaEtapaConfiguracao;
  completo: boolean;
};

export type InputProgressoConfiguracaoNegocio = {
  totalCustosFixos: number;
  totalCustosVariaveis: number;
  maoObraConfigurada: boolean;
  produtos: ProdutoListItem[];
  metaFaturamentoMensal: number;
};

function temCustosConfigurados(input: InputProgressoConfiguracaoNegocio): boolean {
  return input.totalCustosFixos > 0 || input.totalCustosVariaveis > 0;
}

function temMetasConfiguradas(metaFaturamentoMensal: number): boolean {
  return metaFaturamentoMensal > 0;
}

export function calcularProgressoConfiguracaoNegocio(
  input: InputProgressoConfiguracaoNegocio,
): ProgressoConfiguracaoNegocio {
  const custosOk = temCustosConfigurados(input);
  const maoObraOk = input.maoObraConfigurada;
  const precificacaoOk = temPrecificacaoRealizada(input.produtos);
  const metasOk = temMetasConfiguradas(input.metaFaturamentoMensal);

  const etapas: EtapaConfiguracaoNegocio[] = [
    { id: 'custos', rotulo: 'Custos configurados', concluido: custosOk },
    { id: 'mao_obra', rotulo: 'Mão de obra configurada', concluido: maoObraOk },
    { id: 'precificacao', rotulo: 'Produtos precificados', concluido: precificacaoOk },
    { id: 'metas', rotulo: 'Metas configuradas', concluido: metasOk },
  ];

  let proximaEtapa: ProximaEtapaConfiguracao = null;

  if (!custosOk) {
    proximaEtapa = { tipo: 'navegar', rotulo: 'Ir para Custos', rota: '/custos' };
  } else if (!maoObraOk) {
    proximaEtapa = { tipo: 'scroll-mao-obra', rotulo: 'Configurar mão de obra' };
  } else if (!precificacaoOk) {
    proximaEtapa = { tipo: 'scroll-produtos', rotulo: 'Ir para Precificação' };
  } else if (!metasOk) {
    proximaEtapa = { tipo: 'navegar', rotulo: 'Definir metas', rota: '/metas' };
  }

  return {
    etapas,
    proximaEtapa,
    completo: etapas.every((etapa) => etapa.concluido),
  };
}
