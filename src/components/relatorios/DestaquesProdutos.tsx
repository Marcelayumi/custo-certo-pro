import { BarChart3, CircleDollarSign, TrendingDown, Trophy, Wallet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  avaliarIndicadorPortfolio,
  formatarValorRanking,
  nomeProdutoDestaque,
  rotuloCategoriaProduto,
  type DestaqueProduto,
  type DestaquesProdutos,
  type PapelIndicadorPortfolio,
  type SemanticoPortfolio,
} from '@/lib/relatorios/analiseCatalogo';
import { cn } from '@/lib/utils';

type DestaquesProdutosProps = {
  destaques: DestaquesProdutos;
};

type LinhaResumo = {
  id: string;
  Icone: typeof Trophy;
  indicador: string;
  destaque: DestaqueProduto;
  tipoValor: 'margem' | 'lucro';
  papel: PapelIndicadorPortfolio;
};

const corAvaliacao: Record<SemanticoPortfolio, string> = {
  positive: 'text-positive-surface-foreground',
  attention: 'text-attention-surface-foreground',
  critical: 'text-critical-surface-foreground',
};

const pontoAvaliacao: Record<SemanticoPortfolio, string> = {
  positive: 'bg-positive-surface-foreground',
  attention: 'bg-attention-surface-foreground',
  critical: 'bg-critical-surface-foreground',
};

/**
 * Resumo executivo do portfólio — tabela compacta com destaques de margem e lucro.
 */
export function DestaquesProdutosSection({ destaques }: DestaquesProdutosProps) {
  const mostrarMargem = destaques.menorMargem.comparacaoValida;
  const mostrarLucro = destaques.menosLucrativo.comparacaoValida;
  const podeExibir = mostrarMargem || mostrarLucro;

  const linhas: LinhaResumo[] = [];
  if (mostrarMargem) {
    linhas.push(
      {
        id: 'maior-margem',
        Icone: Trophy,
        indicador: 'Maior margem',
        destaque: destaques.maiorMargem,
        tipoValor: 'margem',
        papel: 'maior',
      },
      {
        id: 'menor-margem',
        Icone: TrendingDown,
        indicador: 'Menor margem',
        destaque: destaques.menorMargem,
        tipoValor: 'margem',
        papel: 'menor',
      },
    );
  }
  if (mostrarLucro) {
    linhas.push(
      {
        id: 'maior-lucro',
        Icone: CircleDollarSign,
        indicador: 'Maior lucro unitário',
        destaque: destaques.maisLucrativo,
        tipoValor: 'lucro',
        papel: 'maior',
      },
      {
        id: 'menor-lucro',
        Icone: Wallet,
        indicador: 'Menor lucro unitário',
        destaque: destaques.menosLucrativo,
        tipoValor: 'lucro',
        papel: 'menor',
      },
    );
  }

  const linhasValidas = linhas.filter((l) => l.destaque.produto != null);

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 size={18} className="text-muted-foreground shrink-0" aria-hidden />
          Resumo do Portfólio
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Principais indicadores dos produtos precificados.
        </p>
      </div>

      {!podeExibir || linhasValidas.length === 0 ? (
        <Card className="border bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30 shadow-none">
          <CardContent className="py-4 px-4">
            <p className="text-sm leading-relaxed">
              Ainda não existem produtos suficientes para comparar margem e lucratividade entre os
              produtos.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-lg border border-border/70 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-border/60">
                <TableHead className="h-9 px-3 text-xs">Indicador</TableHead>
                <TableHead className="h-9 px-3 text-xs">Produto</TableHead>
                <TableHead className="h-9 px-3 text-xs">Categoria</TableHead>
                <TableHead className="h-9 px-3 text-xs text-right">Valor</TableHead>
                <TableHead className="h-9 px-3 text-xs text-right">Avaliação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhasValidas.map((linha) => {
                const produto = linha.destaque.produto!;
                const categoria = rotuloCategoriaProduto(produto) ?? '—';
                const valor = formatarValorRanking(linha.tipoValor, linha.destaque.valor);
                const aval = avaliarIndicadorPortfolio(
                  linha.papel,
                  linha.tipoValor,
                  linha.destaque.valor,
                );
                const Icone = linha.Icone;

                return (
                  <TableRow key={linha.id} className="hover:bg-muted/30 border-border/50">
                    <TableCell className="px-3 py-2.5 align-middle">
                      <div className="flex items-center gap-2 min-w-0">
                        <Icone
                          size={15}
                          className="shrink-0 text-muted-foreground"
                          aria-hidden
                        />
                        <span className="text-sm text-muted-foreground truncate">
                          {linha.indicador}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-2.5 align-middle">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate leading-tight">
                          {nomeProdutoDestaque(produto)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {categoria}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-2.5 align-middle">
                      <span className="text-sm text-muted-foreground">{categoria}</span>
                    </TableCell>
                    <TableCell className="px-3 py-2.5 align-middle text-right">
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {valor}
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-2.5 align-middle text-right">
                      <span
                        className={cn(
                          'inline-flex items-center justify-end gap-1.5 text-sm font-medium',
                          corAvaliacao[aval.semantico],
                        )}
                      >
                        <span
                          className={cn(
                            'size-1.5 rounded-full shrink-0',
                            pontoAvaliacao[aval.semantico],
                          )}
                          aria-hidden
                        />
                        {aval.rotulo}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
