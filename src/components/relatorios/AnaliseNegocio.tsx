import { useCallback, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { AssistenteInteligenteAnaliseNegocio } from '@/components/relatorios/AssistenteInteligenteAnaliseNegocio';
import { DestaquesCategorias } from '@/components/relatorios/DestaquesCategorias';
import { DestaquesProdutosSection } from '@/components/relatorios/DestaquesProdutos';
import { ExportarRelatorioMenu } from '@/components/relatorios/ExportarRelatorioMenu';
import { GraficoDistribuicaoCategorias } from '@/components/relatorios/GraficoDistribuicaoCategorias';
import { VisaoGeralProdutos } from '@/components/relatorios/VisaoGeralProdutos';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { useProductHealth } from '@/hooks/useProductHealth';
import { construirAnaliseCatalogo } from '@/lib/relatorios/analiseCatalogo';
import {
  calcularIndicadoresSaude,
  construirAssistenteAnaliseNegocio,
} from '@/lib/relatorios/assistenteAnaliseNegocio';
import { exportarAnaliseNegocioPdf } from '@/lib/relatorios/exportarAnaliseNegocioPdf';

export function AnaliseNegocio() {
  const { produtos, fichas, isLoading } = useProductCatalog('relatorios-analise-negocio');
  const { porProdutoId } = useProductHealth(produtos, fichas, null, false);
  const { negocioNome } = useConfiguracoesNegocio();

  const analise = useMemo(
    () => construirAnaliseCatalogo(produtos, porProdutoId, fichas),
    [produtos, porProdutoId, fichas],
  );

  const indicadores = useMemo(() => calcularIndicadoresSaude(analise), [analise]);

  const assistente = useMemo(
    () => construirAssistenteAnaliseNegocio(analise.resumo),
    [analise.resumo],
  );

  const handleExportarPdf = useCallback(() => {
    exportarAnaliseNegocioPdf(analise, assistente, indicadores, negocioNome || undefined);
  }, [analise, assistente, indicadores, negocioNome]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-40 ml-auto" />
        <Skeleton className="h-28 w-full" />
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
        <ExportarRelatorioMenu onExportarPdf={handleExportarPdf} desabilitado={isLoading} />
      </div>

      <AssistenteInteligenteAnaliseNegocio resumo={assistente} />

      <VisaoGeralProdutos indicadores={indicadores} />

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
    </div>
  );
}
