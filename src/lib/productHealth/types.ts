import type { TipoProduto } from '@/types';

/** Status padronizado de saúde do produto (fonte única de verdade no frontend). */
export type ProductHealthStatus = 'POSITIVE' | 'WARNING' | 'CRITICAL';

export type MargemClassificacao = 'SAUDAVEL' | 'APERTADA' | 'NEGATIVA' | 'INDEFINIDA';

/** Mesmo limiar do backend (DashboardService.MARGEM_MINIMA_SAUDAVEL). */
export const MARGEM_MINIMA_SAUDAVEL = 10;

export interface ProductHealthInput {
  id: string;
  nome: string;
  tipo: TipoProduto | string;
  precoVenda: number;
  custoProducao: number;
  temFichaTecnica: boolean;
  taxasPercentuais?: number;
  taxasFixas?: number;
}

export interface ProductHealth {
  produtoId: string;
  nome: string;
  tipo: string;
  precoVenda: number;
  custoProducao: number;
  lucroPorUnidade: number;
  margemPercentual: number;
  margemClassificacao: MargemClassificacao;
  status: ProductHealthStatus;
  temFichaTecnica: boolean;
  precoDefinido: boolean;
  custoDisponivel: boolean;
  prontoParaPrecificacao: boolean;
  emRiscoFinanceiro: boolean;
  podeSerDestaqueLucrativo: boolean;
  motivosWarning: string[];
  motivosCritical: string[];
  /** Texto orientativo para badges e cards. */
  labelStatus: string;
}

export interface ProductHealthReport {
  itens: ProductHealth[];
  margemMedia: number;
  quantidadePositive: number;
  quantidadeWarning: number;
  quantidadeCritical: number;
  produtosMaisLucrativos: ProductHealth[];
  produtosEmRisco: ProductHealth[];
}

export interface DashboardHealthView {
  produtosEmRisco: ProductHealth[];
  maisLucrativo: ProductHealth | null;
  margemMedia: number;
  quantidadeEmRisco: number;
}
