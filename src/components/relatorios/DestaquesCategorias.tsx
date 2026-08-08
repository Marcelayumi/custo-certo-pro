import { Card, CardContent } from '@/components/ui/card';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import type { RankingsCatalogo } from '@/lib/relatorios/analiseCatalogo';

const MSG_SEM_COMPARACAO =
  'Ainda não há categorias suficientes para realizar esta comparação.';

type DestaquesCategoriasProps = {
  rankings: RankingsCatalogo;
};

function CardDestaque({
  titulo,
  categoria,
  detalhe,
}: {
  titulo: string;
  /** Nome da categoria; se ausente, exibe a mensagem de dados insuficientes. */
  categoria?: string | null;
  detalhe?: string | null;
}) {
  const semDados = !categoria;

  return (
    <Card className="border border-border/70 shadow-none">
      <CardContent className="pt-4 pb-4">
        <p className="text-xs text-muted-foreground">{titulo}</p>
        {semDados ? (
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{MSG_SEM_COMPARACAO}</p>
        ) : (
          <>
            <p className="text-base font-bold text-foreground mt-1.5 tracking-wide uppercase">
              {categoria}
            </p>
            {detalhe && (
              <p className="text-sm font-semibold text-foreground/80 mt-0.5">{detalhe}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function DestaquesCategorias({ rankings }: DestaquesCategoriasProps) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Destaques das categorias</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Comparativos entre categorias com dados válidos.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <CardDestaque
          titulo="Categoria com maior margem média"
          categoria={rankings.maiorMargemMedia?.rotulo}
          detalhe={
            rankings.maiorMargemMedia
              ? formatarPorcentagem(rankings.maiorMargemMedia.margemMedia ?? 0)
              : null
          }
        />
        <CardDestaque
          titulo="Categoria com menor margem média"
          categoria={rankings.menorMargemMedia?.rotulo}
          detalhe={
            rankings.menorMargemMedia
              ? formatarPorcentagem(rankings.menorMargemMedia.margemMedia ?? 0)
              : null
          }
        />
        <CardDestaque
          titulo="Categoria com maior quantidade de produtos"
          categoria={rankings.maiorQuantidade?.rotulo}
          detalhe={
            rankings.maiorQuantidade
              ? `${rankings.maiorQuantidade.quantidade} ${
                  rankings.maiorQuantidade.quantidade === 1 ? 'produto' : 'produtos'
                }`
              : null
          }
        />
        <CardDestaque
          titulo="Categoria com maior faturamento"
          categoria={rankings.maiorFaturamento?.rotulo}
          detalhe={
            rankings.maiorFaturamento
              ? formatarMoeda(rankings.maiorFaturamento.faturamentoCatalogo)
              : null
          }
        />
        <CardDestaque
          titulo="Categoria com menor faturamento"
          categoria={rankings.menorFaturamento?.rotulo}
          detalhe={
            rankings.menorFaturamento
              ? formatarMoeda(rankings.menorFaturamento.faturamentoCatalogo)
              : null
          }
        />
        <CardDestaque
          titulo="Categoria que precisa de atenção"
          categoria={rankings.categoriaAtencao?.rotulo}
          detalhe={
            rankings.categoriaAtencao
              ? `${formatarPorcentagem(rankings.categoriaAtencao.margemMedia ?? 0)} de margem`
              : null
          }
        />
      </div>
    </section>
  );
}
