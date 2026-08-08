import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { AssistenteProLabore } from '@/components/custos/AssistenteProLabore';
import { AvisoEdicaoPosterior } from '@/components/importacao/assistente/AvisoEdicaoPosterior';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { Label } from '@/components/ui/label';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useCustosFixos } from '@/hooks/useCustos';
import { useCustosVariaveisMes } from '@/hooks/useCustosVariaveisMes';
import { useFaturamento } from '@/hooks/useFaturamento';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { AVISO_EDICAO_POSTERIOR_PRO_LABORE } from '@/lib/importacao/assistente/textosOrientacaoConfigPreparacao';

type ModalConfigProLaboreProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSalvo: () => void;
};

/**
 * Pró-labore = retirada mensal dos proprietários (campo pro_labore).
 * Independente da mão de obra produtiva (salario_producao / custo por minuto).
 */
export function ModalConfigProLabore({
  open,
  onOpenChange,
  onSalvo,
}: ModalConfigProLaboreProps) {
  const { proLabore, atualizarAsync, isConfigLoaded } = useConfiguracoesNegocio();
  const { totalCustosFixos, custosFixos } = useCustosFixos();
  const { totalCustosVariaveisMes, mesSincronizado: variaveisOk } = useCustosVariaveisMes();
  const { totalMes: faturamentoMesAtual, isLoading: loadingFat } = useFaturamento();

  const [valor, setValor] = useState(0);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (open) setValor(proLabore);
  }, [open, proLabore]);

  const salvar = async () => {
    if (valor <= 0) {
      toast.error('Informe o valor mensal do pró-labore.');
      return;
    }
    setSalvando(true);
    try {
      await atualizarAsync({ pro_labore: valor });
      toast.success('Pró-labore salvo com sucesso.');
      onOpenChange(false);
      onSalvo();
    } catch (err) {
      toast.error(getApiErrorMessage(err) || 'Não foi possível salvar o pró-labore.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg bg-card">
        <DialogHeader>
          <DialogTitle>Configurar pró-labore</DialogTitle>
          <DialogDescription>
            Pró-labore é a remuneração mensal dos proprietários pelo trabalho realizado no negócio.
            Ele não é o mesmo que mão de obra de produção e também não é a mesma coisa que lucro. O
            CustoCerto utilizará esse valor para avaliar a sustentabilidade mensal do negócio — não
            para alterar o custo por minuto nem o preço de cada produto.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div>
            <Label className="input-label">Retirada mensal</Label>
            <InputMoeda
              value={valor}
              onChange={setValor}
              className="bg-background"
              placeholder="Ex.: 1.600"
            />
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
              Esse valor é diferente da mão de obra de produção e não entra no preço dos produtos
              por rateio.
            </p>
          </div>

          <AssistenteProLabore
            proLabore={valor}
            faturamento={faturamentoMesAtual}
            custosFixos={totalCustosFixos}
            custosVariaveis={totalCustosVariaveisMes}
            dadosCarregados={isConfigLoaded && variaveisOk && !loadingFat}
            custosCompletos={custosFixos.length > 0 || totalCustosVariaveisMes > 0}
          />
        </div>

        <AvisoEdicaoPosterior>{AVISO_EDICAO_POSTERIOR_PRO_LABORE}</AvisoEdicaoPosterior>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={salvando}
          >
            Cancelar
          </Button>
          <Button type="button" onClick={() => void salvar()} disabled={salvando || valor <= 0}>
            {salvando ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Salvando…
              </>
            ) : (
              'Salvar'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
