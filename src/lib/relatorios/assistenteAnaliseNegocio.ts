import type { ResumoCatalogo, AnaliseCatalogoCompleta } from '@/lib/relatorios/analiseCatalogo';
import { gerarProximosPassos, temPendenciasProdutos } from '@/lib/relatorios/proximosPassos';
import {
  MENSAGEM_RESUMO_ASSISTENTE,
  ROTULO_CTA_RESOLVER,
  TITULO_ASSISTENTE,
  TITULO_PENDENCIA,
  quantidadeCustoDesatualizadoSemDuplicarSemFicha,
} from '@/lib/assistente/assistenteNomenclatura';

export type SemanticoAnaliseNegocio = 'positive' | 'attention' | 'critical' | 'neutral';

export type OrientacaoAnaliseNegocio = {
  texto: string;
  semantico: SemanticoAnaliseNegocio;
};

/** Pendência acionável no modal (padrão Produtos / Precificação). */
export type PendenciaAssistenteAnaliseNegocio = {
  id: string;
  tituloModal: string;
  rotuloQuantidade: string;
  ctaRotulo: string;
  ctaRota: string;
};

export type ResumoAssistenteAnaliseNegocio = {
  semantico: SemanticoAnaliseNegocio;
  titulo: string;
  mensagemPrincipal: string;
  orientacoes: OrientacaoAnaliseNegocio[];
  pendencias: PendenciaAssistenteAnaliseNegocio[];
  /** Ex.: "Resolver pendências" (abre modal) ou "Cadastrar produtos" (ação única). */
  ctaRotulo: string | null;
  /** Só para ação única sem modal (ex.: catálogo vazio). */
  ctaRota: string | null;
};

export type IndicadoresSaudeNegocio = {
  percentualCadastro: number;
  produtosLucrativos: number;
  produtosComMargem: number;
  percentualLucrativos: number;
  margemNegativa: number;
  margemMediaCatalogo: number | null;
  precificados: number;
  totalVendaveis: number;
  comFichaProduzidos: number;
  totalProduzidos: number;
};

function plural(n: number, singular: string, pluralizado: string): string {
  return n === 1 ? singular : pluralizado;
}

const TITULO_MODAL_POR_PENDENCIA: Record<string, string> = {
  'margem-negativa': TITULO_PENDENCIA['margem-negativa'],
  'sem-ficha': TITULO_PENDENCIA['sem-ficha'],
  'sem-preco': TITULO_PENDENCIA['sem-preco'],
  'sem-categoria': TITULO_PENDENCIA.outros,
  'custo-desatualizado': TITULO_PENDENCIA['custo-desatualizado'],
  'margem-baixa': TITULO_PENDENCIA['margem-baixa'],
};

function quantidadePendencia(id: string, resumo: ResumoCatalogo): number {
  switch (id) {
    case 'margem-negativa':
      return resumo.margemNegativa;
    case 'sem-ficha':
      return resumo.semFicha;
    case 'sem-preco':
      return resumo.pendentes;
    case 'sem-categoria':
      return resumo.semCategoria;
    case 'custo-desatualizado':
      return quantidadeCustoDesatualizadoSemDuplicarSemFicha(
        resumo.custoDesatualizado,
        resumo.semFicha,
      );
    case 'margem-baixa':
      return resumo.margemBaixa;
    default:
      return 0;
  }
}

function montarPendenciasModal(resumo: ResumoCatalogo): PendenciaAssistenteAnaliseNegocio[] {
  return gerarProximosPassos(resumo)
    .filter((p) => p.ctaRota && p.ctaRotulo)
    .map((p) => {
      const quantidade = quantidadePendencia(p.id, resumo);
      if (quantidade <= 0) return null;
      return {
        id: p.id,
        tituloModal: TITULO_MODAL_POR_PENDENCIA[p.id] ?? p.mensagem,
        rotuloQuantidade: quantidade === 1 ? '1 produto' : `${quantidade} produtos`,
        ctaRotulo: p.ctaRotulo!,
        ctaRota: p.ctaRota!,
      };
    })
    .filter((p): p is PendenciaAssistenteAnaliseNegocio => p !== null);
}

/**
 * Percentual de cadastro completo com base nas pendências já calculadas
 * (ficha, preço, categoria, custo) — sem alterar regras existentes.
 */
export function calcularPercentualCadastroCompleto(
  resumo: ResumoCatalogo,
  idsComPendenciaCadastro: number,
): number {
  if (resumo.cadastrados <= 0) return 0;
  const completos = Math.max(0, resumo.cadastrados - idsComPendenciaCadastro);
  return (completos / resumo.cadastrados) * 100;
}

export function calcularIndicadoresSaude(
  analise: AnaliseCatalogoCompleta,
): IndicadoresSaudeNegocio {
  const { resumo, atencao } = analise;

  const idsPendencia = new Set<string>();
  for (const p of atencao.semFicha) idsPendencia.add(p.id);
  for (const p of atencao.semPreco) idsPendencia.add(p.id);
  for (const p of atencao.semCategoria) idsPendencia.add(p.id);
  for (const p of atencao.custoDesatualizado) {
    if (p.temFicha) idsPendencia.add(p.id);
  }

  const totalVendaveis = resumo.precificados + resumo.pendentes;
  const produtosComMargem = resumo.produtosComMargem;
  const produtosLucrativos = resumo.produtosLucrativos;
  const comFichaProduzidos = Math.max(0, resumo.produzidos - resumo.semFicha);

  return {
    percentualCadastro: calcularPercentualCadastroCompleto(resumo, idsPendencia.size),
    produtosLucrativos,
    produtosComMargem,
    percentualLucrativos:
      produtosComMargem > 0 ? (produtosLucrativos / produtosComMargem) * 100 : 0,
    margemNegativa: resumo.margemNegativa,
    margemMediaCatalogo: resumo.margemMediaCatalogo,
    precificados: resumo.precificados,
    totalVendaveis,
    comFichaProduzidos,
    totalProduzidos: resumo.produzidos,
  };
}

export function construirAssistenteAnaliseNegocio(
  resumo: ResumoCatalogo,
): ResumoAssistenteAnaliseNegocio {
  const titulo = TITULO_ASSISTENTE;
  const custoDesatualizado = quantidadeCustoDesatualizadoSemDuplicarSemFicha(
    resumo.custoDesatualizado,
    resumo.semFicha,
  );

  if (resumo.cadastrados === 0) {
    return {
      semantico: 'neutral',
      titulo,
      mensagemPrincipal:
        'Cadastre seus primeiros produtos para o CustoCerto começar a analisar a saúde do negócio.',
      orientacoes: [],
      pendencias: [],
      ctaRotulo: 'Cadastrar produtos',
      ctaRota: '/produtos',
    };
  }

  if (!temPendenciasProdutos(resumo)) {
    return {
      semantico: 'positive',
      titulo,
      mensagemPrincipal: MENSAGEM_RESUMO_ASSISTENTE.excelente,
      orientacoes: [
        {
          texto: 'Nenhum produto está sendo vendido com prejuízo.',
          semantico: 'positive',
        },
      ],
      pendencias: [],
      ctaRotulo: null,
      ctaRota: null,
    };
  }

  // Ordem no card: Crítico → Atenção → Organização
  const orientacoes: OrientacaoAnaliseNegocio[] = [];
  if (resumo.margemNegativa > 0) {
    orientacoes.push({
      texto: `${resumo.margemNegativa} ${plural(resumo.margemNegativa, 'produto com prejuízo', 'produtos com prejuízo')}`,
      semantico: 'critical',
    });
  }
  if (resumo.margemBaixa > 0) {
    orientacoes.push({
      texto: `${resumo.margemBaixa} ${plural(resumo.margemBaixa, 'produto com margem baixa', 'produtos com margem baixa')}`,
      semantico: 'attention',
    });
  }
  if (resumo.pendentes > 0) {
    orientacoes.push({
      texto: `${resumo.pendentes} ${plural(resumo.pendentes, 'produto sem preço', 'produtos sem preço')}`,
      semantico: 'attention',
    });
  }
  if (resumo.semFicha > 0) {
    orientacoes.push({
      texto: `${resumo.semFicha} ${plural(resumo.semFicha, 'produto sem ficha técnica', 'produtos sem ficha técnica')}`,
      semantico: 'attention',
    });
  }
  if (custoDesatualizado > 0) {
    orientacoes.push({
      texto: `${custoDesatualizado} ${plural(custoDesatualizado, 'produto com custos desatualizados', 'produtos com custos desatualizados')}`,
      semantico: 'attention',
    });
  }
  if (resumo.semCategoria > 0) {
    orientacoes.push({
      texto: `${resumo.semCategoria} ${plural(resumo.semCategoria, 'produto classificado como "Outros"', 'produtos classificados como "Outros"')}`,
      semantico: 'neutral',
    });
  }

  let mensagemPrincipal = MENSAGEM_RESUMO_ASSISTENTE.atencao;
  let semantico: SemanticoAnaliseNegocio = 'attention';

  if (resumo.margemNegativa > 0) {
    mensagemPrincipal = MENSAGEM_RESUMO_ASSISTENTE.critico;
    semantico = 'critical';
  }

  const pendencias = montarPendenciasModal(resumo);

  return {
    semantico,
    titulo,
    mensagemPrincipal,
    orientacoes: orientacoes.slice(0, 5),
    pendencias,
    ctaRotulo: pendencias.length > 0 ? ROTULO_CTA_RESOLVER : null,
    ctaRota: null,
  };
}
