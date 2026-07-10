import { Card, CardContent } from '@/components/ui/card';
import {
  formatarValorRanking,
  nomeProdutoDestaque,
  type DestaquesProdutos,
} from '@/lib/relatorios/analiseCatalogo';
import { cn } from '@/lib/utils';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

type DestaquesProdutosProps = {
  destaques: DestaquesProdutos;
};

function CardDestaqueProduto({
  rotulo,
  nome,
  valor,
  semantico,
  auxiliar,
}: {
  rotulo: string;
  nome: string;
  valor: string;
  semantico: keyof typeof badgeSemantico;
  auxiliar?: string;
}) {
  return (
    <Card className={cn('border', badgeSemantico[semantico])}>
      <CardContent className="pt-4 pb-4">
        <p className="text-xs text-muted-foreground">{rotulo}</p>
        <p className="text-sm font-semibold mt-1 truncate">{nome}</p>
        <p className="text-sm text-muted-foreground mt-1">{valor}</p>
        {auxiliar && <p className="text-xs text-muted-foreground mt-2">{auxiliar}</p>}
      </CardContent>
    </Card>
  );
}

export function DestaquesProdutosSection({ destaques }: DestaquesProdutosProps) {
  const msgComparacao = 'Ainda não existem produtos suficientes para comparação.';

  const semanticoMenorMargem =
    destaques.menorMargem.produto && destaques.menorMargem.comparacaoValida
      ? destaques.menorMargem.valor < 0
        ? 'critical'
        : 'attention'
      : 'neutral';

  const semanticoMenosLucrativo =
    destaques.menosLucrativo.produto && destaques.menosLucrativo.comparacaoValida
      ? destaques.menosLucrativo.valor < 0
        ? 'critical'
        : 'attention'
      : 'neutral';

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Destaques dos produtos</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Com base nos preços e custos já cadastrados.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <CardDestaqueProduto
          rotulo="Produto com maior margem"
          nome={nomeProdutoDestaque(destaques.maiorMargem.produto)}
          valor={formatarValorRanking('margem', destaques.maiorMargem.valor)}
          semantico="positive"
        />
        <CardDestaqueProduto
          rotulo="Produto com menor margem"
          nome={nomeProdutoDestaque(destaques.menorMargem.produto)}
          valor={
            destaques.menorMargem.produto
              ? formatarValorRanking('margem', destaques.menorMargem.valor)
              : formatarValorRanking('margem', 0)
          }
          semantico={semanticoMenorMargem}
          auxiliar={!destaques.menorMargem.comparacaoValida ? msgComparacao : undefined}
        />
        <CardDestaqueProduto
          rotulo="Produto mais lucrativo"
          nome={nomeProdutoDestaque(destaques.maisLucrativo.produto)}
          valor={formatarValorRanking('lucro', destaques.maisLucrativo.valor)}
          semantico="positive"
        />
        <CardDestaqueProduto
          rotulo="Produto menos lucrativo"
          nome={nomeProdutoDestaque(destaques.menosLucrativo.produto)}
          valor={
            destaques.menosLucrativo.produto
              ? formatarValorRanking('lucro', destaques.menosLucrativo.valor)
              : formatarValorRanking('lucro', 0)
          }
          semantico={semanticoMenosLucrativo}
          auxiliar={!destaques.menosLucrativo.comparacaoValida ? msgComparacao : undefined}
        />
      </div>
    </section>
  );
}
