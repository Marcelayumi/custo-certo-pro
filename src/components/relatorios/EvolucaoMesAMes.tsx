import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { TrendingUp } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatarMoeda } from '@/lib/formatters';
import {
  isMesSelecionadoEvolucao,
  prepararEvolucaoMesAMes,
  type EvolucaoMesAMesItem,
} from '@/lib/relatorios/evolucaoMesAMes';

type EvolucaoMesAMesProps = {
  itens: EvolucaoMesAMesItem[];
  mesSelecionadoKey?: string;
  /** Reservado para painel/gráfico ao clicar em um mês. */
  onMesSelecionado?: (item: EvolucaoMesAMesItem) => void;
};

export function EvolucaoMesAMes({ itens, mesSelecionadoKey, onMesSelecionado }: EvolucaoMesAMesProps) {
  const linhas = prepararEvolucaoMesAMes(itens, { mesSelecionadoKey });

  if (linhas.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <TrendingUp size={20} />
          Evolução mês a mês
        </CardTitle>
        <CardDescription>
          Faturamento, custos totais e resultado dos últimos meses para você enxergar tendências.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {linhas.map((r) => {
            const selecionado = isMesSelecionadoEvolucao(r, mesSelecionadoKey);
            return (
              <button
                key={r.mesKey}
                type="button"
                onClick={() => onMesSelecionado?.(r)}
                className={`w-full flex items-center justify-between p-3 rounded-lg text-sm text-left transition-colors ${
                  selecionado ? 'bg-primary/10 border border-primary/20' : 'bg-muted/20 hover:bg-muted/30'
                }`}
              >
                <span className="font-medium capitalize">{format(r.mes, 'MMMM yyyy', { locale: ptBR })}</span>
                <div className="flex items-center gap-4 text-muted-foreground">
                  <span>Faturamento: {formatarMoeda(r.faturamento)}</span>
                  <span>Custos: {formatarMoeda(r.custosFixos + r.custosVariaveis)}</span>
                  <span className={r.resultado >= 0 ? 'text-success font-medium' : 'text-destructive font-medium'}>
                    {r.resultado >= 0 ? 'Lucro' : 'Prejuízo'}: {formatarMoeda(r.resultado)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
