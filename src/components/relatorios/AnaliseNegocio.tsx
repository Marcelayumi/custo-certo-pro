import { useCallback, useMemo, useRef, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { BotaoExportarPdf } from '@/components/relatorios/BotaoExportarPdf';
import { DestaquesCategorias } from '@/components/relatorios/DestaquesCategorias';
import { DestaquesProdutosSection } from '@/components/relatorios/DestaquesProdutos';
import { GraficoDistribuicaoCategorias } from '@/components/relatorios/GraficoDistribuicaoCategorias';
import { ProdutosAtencao } from '@/components/relatorios/ProdutosAtencao';
import { ProximosPassosSugeridos } from '@/components/relatorios/ProximosPassosSugeridos';
import { VisaoGeralProdutos } from '@/components/relatorios/VisaoGeralProdutos';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { useProductHealth } from '@/hooks/useProductHealth';
import {
  construirAnaliseCatalogo,
  type FiltroAtencaoNegocio,
} from '@/lib/relatorios/analiseCatalogo';
import { exportarAnaliseNegocioPdf } from '@/lib/relatorios/exportarAnaliseNegocioPdf';
import { gerarProximosPassos, temPendenciasProdutos } from '@/lib/relatorios/proximosPassos';

export function AnaliseNegocio() {
  const { produtos, fichas, isLoading } = useProductCatalog('relatorios-analise-negocio');
  const { porProdutoId } = useProductHealth(produtos, fichas, null, false);
  const { negocioNome } = useConfiguracoesNegocio();

  const [filtroAtencao, setFiltroAtencao] = useState<FiltroAtencaoNegocio | null>(null);
  const blocoRefs = useRef<Partial<Record<FiltroAtencaoNegocio, HTMLDivElement | null>>>({});

  const analise = useMemo(
    () => construirAnaliseCatalogo(produtos, porProdutoId, fichas),
    [produtos, porProdutoId, fichas],
  );

  const proximosPassos = useMemo(
    () => gerarProximosPassos(analise.resumo),
    [analise.resumo],
  );

  const tudoConfigurado =
    analise.resumo.cadastrados > 0 && !temPendenciasProdutos(analise.resumo);

  const selecionarAtencao = useCallback((filtro: FiltroAtencaoNegocio) => {
    setFiltroAtencao(filtro);
    requestAnimationFrame(() => {
      blocoRefs.current[filtro]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  const handleExportarPdf = useCallback(() => {
    exportarAnaliseNegocioPdf(analise, proximosPassos, negocioNome || undefined);
  }, [analise, proximosPassos, negocioNome]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-40 ml-auto" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-end">
        <BotaoExportarPdf onExportar={handleExportarPdf} desabilitado={isLoading} />
      </div>

      <VisaoGeralProdutos
        resumo={analise.resumo}
        filtroAtencaoAtivo={filtroAtencao}
        onSelecionarAtencao={selecionarAtencao}
      />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Distribuição por categoria</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Proporção de produtos produzidos em cada categoria.
          </p>
        </div>
        <GraficoDistribuicaoCategorias categorias={analise.porCategoria} />
      </section>

      <DestaquesCategorias rankings={analise.rankings} />
      <DestaquesProdutosSection destaques={analise.destaquesProdutos} />

      <ProdutosAtencao
        atencao={analise.atencao}
        filtroDestacado={filtroAtencao}
        blocoRefs={blocoRefs}
      />

      <ProximosPassosSugeridos passos={proximosPassos} tudoConfigurado={tudoConfigurado} />
    </div>
  );
}
