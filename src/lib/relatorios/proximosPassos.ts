import type { ResumoCatalogo } from '@/lib/relatorios/analiseCatalogo';
import { quantidadeCustoDesatualizadoSemDuplicarSemFicha } from '@/lib/assistente/assistenteNomenclatura';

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
  const custoDesatualizado = quantidadeCustoDesatualizadoSemDuplicarSemFicha(
    resumo.custoDesatualizado,
    resumo.semFicha,
  );

  // Crítico → Atenção → Organização
  if (resumo.margemNegativa > 0) {
    passos.push({
      id: 'margem-negativa',
      semantico: 'critical',
      prioridade: 1,
      mensagem: `${resumo.margemNegativa} ${plural(resumo.margemNegativa, 'produto está', 'produtos estão')} sendo vendido${resumo.margemNegativa === 1 ? '' : 's'} com prejuízo.`,
      ctaRotulo: 'Revisar preços',
      ctaRota: '/precificacao',
    });
  }

  if (resumo.margemBaixa > 0) {
    passos.push({
      id: 'margem-baixa',
      semantico: 'attention',
      prioridade: 2,
      mensagem: `${resumo.margemBaixa} ${plural(resumo.margemBaixa, 'produto está', 'produtos estão')} com margem abaixo do ideal.`,
      ctaRotulo: 'Revisar margens',
      ctaRota: '/precificacao',
    });
  }

  if (resumo.pendentes > 0) {
    passos.push({
      id: 'sem-preco',
      semantico: 'attention',
      prioridade: 3,
      mensagem: `${resumo.pendentes} ${plural(resumo.pendentes, 'produto ainda não possui', 'produtos ainda não possuem')} preço de venda.`,
      ctaRotulo: 'Definir preços',
      ctaRota: '/precificacao',
    });
  }

  if (resumo.semFicha > 0) {
    passos.push({
      id: 'sem-ficha',
      semantico: 'attention',
      prioridade: 4,
      mensagem: `${resumo.semFicha} ${plural(resumo.semFicha, 'produto sem ficha técnica', 'produtos sem ficha técnica')}. Sem ficha o custo não pode ser calculado.`,
      ctaRotulo: 'Criar fichas',
      ctaRota: '/fichas-tecnicas',
    });
  }

  if (custoDesatualizado > 0) {
    passos.push({
      id: 'custo-desatualizado',
      semantico: 'attention',
      prioridade: 5,
      mensagem: `${custoDesatualizado} ${plural(custoDesatualizado, 'produto utiliza', 'produtos utilizam')} custos que podem estar desatualizados.`,
      ctaRotulo: 'Atualizar custos',
      ctaRota: '/fichas-tecnicas',
    });
  }

  if (resumo.semCategoria > 0) {
    passos.push({
      id: 'sem-categoria',
      semantico: 'neutral',
      prioridade: 6,
      mensagem: `${resumo.semCategoria} ${plural(resumo.semCategoria, 'produto classificado como "Outros"', 'produtos classificados como "Outros"')}.`,
      ctaRotulo: 'Organizar categorias',
      ctaRota: '/produtos',
    });
  }

  const temPendencia =
    resumo.margemNegativa > 0 ||
    resumo.semFicha > 0 ||
    resumo.pendentes > 0 ||
    resumo.semCategoria > 0 ||
    custoDesatualizado > 0 ||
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
  const custoDesatualizado = quantidadeCustoDesatualizadoSemDuplicarSemFicha(
    resumo.custoDesatualizado,
    resumo.semFicha,
  );
  return (
    resumo.margemNegativa > 0 ||
    resumo.semFicha > 0 ||
    resumo.pendentes > 0 ||
    resumo.semCategoria > 0 ||
    custoDesatualizado > 0 ||
    resumo.margemBaixa > 0
  );
}
