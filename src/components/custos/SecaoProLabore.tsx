import { CircleHelp, Edit3, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AssistenteProLabore } from '@/components/custos/AssistenteProLabore';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { Label } from '@/components/ui/label';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { formatarMoeda } from '@/lib/formatters';
import { cn } from '@/lib/utils';

type SecaoProLaboreProps = {
  faturamento: number;
  custosFixos: number;
  custosVariaveis: number;
  dadosCarregados: boolean;
  custosCompletos: boolean;
  className?: string;
};

/**
 * Pró-labore = retirada mensal dos proprietários.
 * Independente da mão de obra produtiva (custo por minuto).
 */
export function SecaoProLabore({
  faturamento,
  custosFixos,
  custosVariaveis,
  dadosCarregados,
  custosCompletos,
  className,
}: SecaoProLaboreProps) {
  const { proLabore, atualizarAsync, isConfigLoaded } = useConfiguracoesNegocio();
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(0);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!editando) setValor(proLabore);
  }, [proLabore, editando]);

  const configurado = proLabore > 0;

  const salvar = async () => {
    if (valor < 0) {
      toast.error('Informe um valor válido de pró-labore.');
      return;
    }
    setSalvando(true);
    try {
      await atualizarAsync({ pro_labore: valor });
      toast.success('Pró-labore salvo com sucesso.');
      setEditando(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err) || 'Não foi possível salvar o pró-labore.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className={cn('space-y-3', className)}>
      <Card className="border-border bg-card shadow-sm">
        <CardContent className="py-3 px-4">
          {!editando ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Wallet size={16} className="text-muted-foreground shrink-0" aria-hidden />
                  <p className="text-lg font-semibold text-foreground">Pró-labore</p>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                        aria-label="Ajuda sobre pró-labore"
                      >
                        <CircleHelp size={14} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs text-xs leading-relaxed">
                      Pró-labore não é o mesmo que mão de obra de produção e também não é lucro.
                      Caso o proprietário também participe da produção, ele pode ser cadastrado nas
                      duas configurações. O valor entra na análise de sustentabilidade mensal, não no
                      preço de cada produto.
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Remuneração mensal dos proprietários do negócio.
                </p>
                <div>
                  <p className="text-muted-foreground text-xs">Retirada mensal</p>
                  <p className="font-medium text-base">
                    {configurado ? formatarMoeda(proLabore) : 'Não configurado'}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Esse valor é usado para avaliar se o negócio cobre seus custos, remunera os
                  proprietários e ainda gera resultado. Não representa o custo do tempo de produção
                  das receitas.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                onClick={() => {
                  setValor(proLabore);
                  setEditando(true);
                }}
                disabled={!isConfigLoaded}
              >
                <Edit3 size={14} className="mr-1.5" />
                {configurado ? 'Editar' : 'Configurar'}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-lg font-semibold text-foreground">Pró-labore</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Remuneração dos proprietários/sócios.
                </p>
              </div>
              <div>
                <Label className="input-label">Retirada mensal</Label>
                <InputMoeda
                  value={valor}
                  onChange={setValor}
                  className="bg-background"
                  placeholder="Ex.: 1.600"
                />
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  Diferente da mão de obra de produção e do lucro. Não altera o custo por minuto nem
                  o preço recomendado por rateio.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditando(false)}
                  disabled={salvando}
                >
                  Cancelar
                </Button>
                <Button type="button" size="sm" onClick={() => void salvar()} disabled={salvando}>
                  Salvar
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <AssistenteProLabore
        proLabore={editando ? valor : proLabore}
        faturamento={faturamento}
        custosFixos={custosFixos}
        custosVariaveis={custosVariaveis}
        dadosCarregados={dadosCarregados}
        custosCompletos={custosCompletos}
      />
    </div>
  );
}
