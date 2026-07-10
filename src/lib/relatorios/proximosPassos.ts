import type { ResumoCatalogo } from '@/lib/relatorios/analiseCatalogo';

export type ProximoPasso = {
  id: string;
  semantico: 'positive' | 'attention' | 'critical' | 'neutral';
  mensagem: string;
  ctaRotulo?: string;
  ctaRota?: string;
  prioridade: number;
};

function plural(n: number, singular: string, pluralizado: string): string {
  return n === 1 ? singular : pluralizado;
}

export function gerarProximosPassos(resumo: ResumoCatalogo): ProximoPasso[] {
  const passos: ProximoPasso[] = [];

  if (resumo.margemNegativa > 0) {
    passos.push({
      id: 'margem-negativa',
      semantico: 'critical',
      prioridade: 1,
      mensagem: `${resumo.margemNegativa} ${plural(resumo.margemNegativa, 'produto está', 'produtos estão')} sendo vendido${resumo.margemNegativa === 1 ? '' : 's'} com prejuízo.`,
      ctaRotulo: 'Precificar Produtos',
      ctaRota: '/precificacao',
    });
  }

  if (resumo.semFicha > 0) {
    passos.push({
      id: 'sem-ficha',
      semantico: 'attention',
      prioridade: 2,
      mensagem: `${resumo.semFicha} ${plural(resumo.semFicha, 'produto ainda não pode ser precificado', 'produtos ainda não podem ser precificados')} porque não possui${resumo.semFicha === 1 ? '' : 'em'} ficha técnica.`,
      ctaRotulo: 'Resolver na Ficha Técnica',
      ctaRota: '/fichas-tecnicas',
    });
  }

  if (resumo.pendentes > 0) {
    passos.push({
      id: 'sem-preco',
      semantico: 'attention',
      prioridade: 3,
      mensagem: `${resumo.pendentes} ${plural(resumo.pendentes, 'produto ainda não possui', 'produtos ainda não possuem')} preço de venda definido.`,
      ctaRotulo: 'Precificar Produtos',
      ctaRota: '/precificacao',
    });
  }

  if (resumo.semCategoria > 0) {
    passos.push({
      id: 'sem-categoria',
      semantico: 'neutral',
      prioridade: 4,
      mensagem: `${resumo.semCategoria} ${plural(resumo.semCategoria, 'produto ainda não possui', 'produtos ainda não possuem')} categoria. Isso reduz a precisão das análises.`,
      ctaRotulo: 'Organizar Categorias',
      ctaRota: '/produtos',
    });
  }

  if (resumo.custoDesatualizado > 0) {
    passos.push({
      id: 'custo-desatualizado',
      semantico: 'attention',
      prioridade: 5,
      mensagem: `${resumo.custoDesatualizado} ${plural(resumo.custoDesatualizado, 'produto utiliza', 'produtos utilizam')} custos que podem estar desatualizados.`,
      ctaRotulo: 'Atualizar Custos',
      ctaRota: '/fichas-tecnicas',
    });
  }

  if (resumo.margemBaixa > 0) {
    passos.push({
      id: 'margem-baixa',
      semantico: 'attention',
      prioridade: 6,
      mensagem: `${resumo.margemBaixa} ${plural(resumo.margemBaixa, 'produto está', 'produtos estão')} com margem abaixo do ideal.`,
      ctaRotulo: 'Precificar Produtos',
      ctaRota: '/precificacao',
    });
  }

  const temPendencia =
    resumo.margemNegativa > 0 ||
    resumo.semFicha > 0 ||
    resumo.pendentes > 0 ||
    resumo.semCategoria > 0 ||
    resumo.custoDesatualizado > 0 ||
    resumo.margemBaixa > 0;

  if (!temPendencia && resumo.cadastrados > 0) {
    passos.push({
      id: 'tudo-ok',
      semantico: 'positive',
      prioridade: 7,
      mensagem:
        'Todos os produtos possuem ficha técnica, categoria, preço e custos atualizados.',
    });
  }

  if (resumo.margemNegativa === 0 && resumo.cadastrados > 0) {
    passos.push({
      id: 'sem-prejuizo',
      semantico: 'positive',
      prioridade: 7,
      mensagem: 'Excelente! Nenhum produto está sendo vendido com prejuízo.',
    });
  }

  return passos.sort((a, b) => a.prioridade - b.prioridade);
}

export function temPendenciasProdutos(resumo: ResumoCatalogo): boolean {
  return (
    resumo.margemNegativa > 0 ||
    resumo.semFicha > 0 ||
    resumo.pendentes > 0 ||
    resumo.semCategoria > 0 ||
    resumo.custoDesatualizado > 0 ||
    resumo.margemBaixa > 0
  );
}
