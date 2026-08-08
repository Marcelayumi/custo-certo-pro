import { useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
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
import { Input } from '@/components/ui/input';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { Label } from '@/components/ui/label';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useMaoDeObraNegocio } from '@/hooks/useMaoDeObraNegocio';
import { atualizarConfiguracaoNegocioSerializado } from '@/lib/custos/atualizarConfiguracaoNegocio';
import {
  saveParticipantesExtras,
  totalEquipeProducao,
} from '@/lib/precificacao/participantesProducao';
import { useTenantId } from '@/lib/auth/tenantScope';
import { useQueryClient } from '@tanstack/react-query';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { AVISO_EDICAO_POSTERIOR_MAO_OBRA } from '@/lib/importacao/assistente/textosOrientacaoConfigPreparacao';

type ModalConfigMaoDeObraProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSalvo: () => void;
};

/**
 * Reutiliza useMaoDeObraNegocio + mesma API de configuração do negócio.
 * Salva explicitamente no CTA para fechar o modal sem depender só do debounce.
 */
export function ModalConfigMaoDeObra({
  open,
  onOpenChange,
  onSalvo,
}: ModalConfigMaoDeObraProps) {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const {
    config,
    isConfigLoaded,
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
  } = useConfiguracoesNegocio();
  const negocioId = config?.id ?? tenantId ?? '';

  const mao = useMaoDeObraNegocio({
    negocioId,
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
    isConfigLoaded: isConfigLoaded && open,
  });

  const [salvando, setSalvando] = useState(false);

  const salvar = async () => {
    if (!mao.configurada) {
      toast.error('Informe o valor mensal da equipe, os dias e as horas de produção.');
      return;
    }
    if (!tenantId || !negocioId) {
      toast.error('Sessão inválida. Faça login novamente.');
      return;
    }

    setSalvando(true);
    try {
      const extras = mao.participantes.slice(1);
      saveParticipantesExtras(negocioId, extras);
      await atualizarConfiguracaoNegocioSerializado(queryClient, tenantId, {
        salario_producao: totalEquipeProducao(mao.participantes),
        dias_producao_mes: mao.diasInput,
        horas_producao_dia: mao.horasInput,
      });
      toast.success('Mão de obra salva com sucesso.');
      onOpenChange(false);
      onSalvo();
    } catch (err) {
      toast.error(getApiErrorMessage(err) || 'Não foi possível salvar a mão de obra.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg bg-card">
        <DialogHeader>
          <DialogTitle>Configurar mão de obra</DialogTitle>
          <DialogDescription>
            Informe quem participa da produção e quanto custa o tempo produtivo. Esses dados entram
            no custo de cada receita pelo tempo de preparo. Se você também é proprietário, o
            pró-labore será configurado separadamente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-3">
            {mao.participantes.map((participante, index) => (
              <div key={participante.id} className="rounded-lg border p-3 space-y-3 bg-background">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">
                    {index === 0 ? 'Participante principal' : `Participante ${index + 1}`}
                  </p>
                  {index > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8"
                      onClick={() => mao.removerParticipante(participante.id)}
                    >
                      <Trash2 size={14} className="mr-1" />
                      Remover
                    </Button>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="input-label">Nome (opcional)</Label>
                    <Input
                      value={participante.nome}
                      onChange={(e) =>
                        mao.atualizarParticipante(participante.id, { nome: e.target.value })
                      }
                      placeholder="Ex.: João"
                      className="bg-background"
                    />
                  </div>
                  <div>
                    <Label className="input-label">Valor mensal da produção</Label>
                    <InputMoeda
                      value={participante.valorMensal}
                      onChange={(valor) =>
                        mao.atualizarParticipante(participante.id, { valorMensal: valor })
                      }
                      className="bg-background"
                      placeholder="Custo do trabalho produtivo"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={mao.adicionarParticipante}
          >
            <Plus size={14} className="mr-2" />
            Adicionar participante
          </Button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="input-label">Dias de produção por mês</Label>
              <Input
                type="number"
                min={1}
                max={31}
                value={mao.diasInput}
                onChange={(e) => mao.atualizarDias(Number(e.target.value) || 0)}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Horas de produção por dia</Label>
              <Input
                type="number"
                min={1}
                max={24}
                value={mao.horasInput}
                onChange={(e) => mao.atualizarHoras(Number(e.target.value) || 0)}
                className="bg-background"
              />
            </div>
          </div>
        </div>

        <AvisoEdicaoPosterior>{AVISO_EDICAO_POSTERIOR_MAO_OBRA}</AvisoEdicaoPosterior>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button type="button" onClick={() => void salvar()} disabled={salvando || !mao.configurada}>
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
