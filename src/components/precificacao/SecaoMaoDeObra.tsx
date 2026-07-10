import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Edit3,
  Info,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import type { ParticipanteProducao } from '@/lib/precificacao/participantesProducao';
import { formatarMoeda } from '@/lib/formatters';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

type SecaoMaoDeObraProps = {
  aberta: boolean;
  onAbertaChange: (aberta: boolean) => void;
  configurada: boolean;
  totalParticipantes: number;
  totalEquipe: number;
  custoMinutoCalc: number;
  custoHoraCalc: number;
  participantes: ParticipanteProducao[];
  diasInput: number;
  horasInput: number;
  rotuloTempoPreparo: string | null;
  isRevendaSelecionado: boolean;
  onAtualizarParticipante: (
    id: string,
    patch: Partial<Pick<ParticipanteProducao, 'nome' | 'valorMensal'>>,
  ) => void;
  onAdicionarParticipante: () => void;
  onRemoverParticipante: (id: string) => void;
  onDiasChange: (valor: number) => void;
  onHorasChange: (valor: number) => void;
};

export function SecaoMaoDeObra({
  aberta,
  onAbertaChange,
  configurada,
  totalParticipantes,
  totalEquipe,
  custoMinutoCalc,
  custoHoraCalc,
  participantes,
  diasInput,
  horasInput,
  rotuloTempoPreparo,
  isRevendaSelecionado,
  onAtualizarParticipante,
  onAdicionarParticipante,
  onRemoverParticipante,
  onDiasChange,
  onHorasChange,
}: SecaoMaoDeObraProps) {
  return (
    <>
      {!configurada && !aberta && (
        <Card className="border-primary/15 bg-primary/5 shadow-sm">
          <CardContent className="pt-6 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-start gap-5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-background/80">
                <Users size={24} className="text-primary" aria-hidden />
              </div>
              <div className="flex-1 space-y-4 min-w-0">
                <div className="space-y-2">
                  <p className="text-lg font-semibold text-foreground">Configure a mão de obra</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    A mão de obra faz parte do custo de produção e será utilizada automaticamente
                    nos cálculos de precificação.
                  </p>
                </div>
                {rotuloTempoPreparo && (
                  <p className="text-sm text-muted-foreground flex items-start gap-2">
                    <span aria-hidden>⏱</span>
                    <span>{rotuloTempoPreparo}</span>
                  </p>
                )}
                <Button type="button" onClick={() => onAbertaChange(true)} className="w-full sm:w-auto">
                  <Users size={16} className="mr-2" />
                  Configurar mão de obra
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Collapsible open={aberta} onOpenChange={onAbertaChange}>
        {(configurada || aberta) && (
          <Card className="border-neutral-surface-foreground/15 shadow-none">
            {!aberta && configurada && (
              <CardContent className="py-3 px-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-sm font-medium text-foreground">Configuração da mão de obra</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {totalParticipantes}{' '}
                        {totalParticipantes === 1 ? 'participante' : 'participantes'}
                      </span>
                      <span>Custo mensal: {formatarMoeda(totalEquipe)}</span>
                      <span>Custo por minuto: {formatarMoeda(custoMinutoCalc)}</span>
                    </div>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => onAbertaChange(true)}>
                    <Edit3 size={14} className="mr-1.5" />
                    Editar
                  </Button>
                </div>
              </CardContent>
            )}

            <CollapsibleContent className="overflow-hidden text-sm transition-all data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
              <CollapsibleTrigger asChild>
                <button type="button" className="w-full text-left">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Users size={18} className="text-muted-foreground" />
                        Configuração da mão de obra
                      </CardTitle>
                      {aberta ? (
                        <ChevronUp size={16} className="shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronDown size={16} className="shrink-0 text-muted-foreground" />
                      )}
                    </div>
                  </CardHeader>
                </button>
              </CollapsibleTrigger>

              <CardContent className="space-y-4 pt-0">
                <div className={`rounded-lg border p-4 space-y-3 ${badgeSemantico.attention}`}>
                  <p className="text-sm font-semibold">Quem deve ser considerado aqui?</p>
                  <p className="text-xs leading-relaxed">
                    Informe apenas as pessoas que participam diretamente da produção dos produtos.
                  </p>
                </div>

                {isRevendaSelecionado && (
                  <Alert className={`${badgeSemantico.neutral} border text-xs`}>
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs text-muted-foreground">
                      O produto selecionado é de revenda — mão de obra não entra no custo dele, mas vale
                      para produtos produzidos.
                    </AlertDescription>
                  </Alert>
                )}

                <div className={`rounded-lg border p-4 ${badgeSemantico.neutral}`}>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs text-muted-foreground">Equipe de produção</p>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          className="text-muted-foreground hover:text-foreground"
                          aria-label="Orientação sobre equipe de produção"
                        >
                          <Info size={12} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs text-xs leading-relaxed">
                        A mão de obra considera apenas quem participa da fabricação dos produtos.
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  <p className="text-2xl font-bold mt-1">{formatarMoeda(totalEquipe)}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {totalParticipantes}{' '}
                    {totalParticipantes === 1 ? 'participante' : 'participantes'}
                  </p>
                </div>

                <div className="space-y-3">
                  {participantes.map((participante, index) => (
                    <div key={participante.id} className="rounded-lg border p-4 space-y-3 bg-background">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium text-foreground">
                          {index === 0 ? 'Participante principal' : `Participante ${index + 1}`}
                        </p>
                        {index > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 shrink-0 text-muted-foreground hover:text-destructive"
                            onClick={() => onRemoverParticipante(participante.id)}
                          >
                            <Trash2 size={14} className="mr-1.5" />
                            Remover
                          </Button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <Label className="input-label">Nome (opcional)</Label>
                          <Input
                            value={participante.nome}
                            onChange={(e) =>
                              onAtualizarParticipante(participante.id, { nome: e.target.value })
                            }
                            placeholder="Ex.: João"
                            className="bg-background"
                          />
                        </div>
                        <div>
                          <Label className="input-label">Valor mensal</Label>
                          <InputMoeda
                            value={participante.valorMensal}
                            onChange={(valor) =>
                              onAtualizarParticipante(participante.id, { valorMensal: valor })
                            }
                            className="bg-background"
                            placeholder="Quanto recebe por mês"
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
                  className="text-muted-foreground"
                  onClick={onAdicionarParticipante}
                >
                  <Plus size={16} className="mr-2" />
                  Adicionar participante da produção
                </Button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="input-label">Dias de produção por mês</Label>
                    <Input
                      type="number"
                      value={diasInput}
                      onChange={(e) => onDiasChange(Number(e.target.value) || 0)}
                      className="bg-background"
                      min={1}
                      max={31}
                    />
                  </div>
                  <div>
                    <Label className="input-label">Horas de produção por dia</Label>
                    <Input
                      type="number"
                      value={horasInput}
                      onChange={(e) => onHorasChange(Number(e.target.value) || 0)}
                      className="bg-background"
                      min={1}
                      max={24}
                      step="0.5"
                    />
                  </div>
                </div>

                {totalEquipe > 0 && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className={`p-3 rounded-lg border ${badgeSemantico.neutral}`}>
                      <p className="text-xs text-muted-foreground">Custo da hora de produção</p>
                      <p className="text-lg font-bold">{formatarMoeda(custoHoraCalc)}</p>
                    </div>
                    <div className={`p-3 rounded-lg border ${badgeSemantico.neutral}`}>
                      <p className="text-xs text-muted-foreground">Custo do minuto de produção</p>
                      <p className="text-lg font-bold">{formatarMoeda(custoMinutoCalc)}</p>
                    </div>
                  </div>
                )}

                {configurada && (
                  <div className="flex justify-end">
                    <Button type="button" variant="outline" size="sm" onClick={() => onAbertaChange(false)}>
                      Concluir
                    </Button>
                  </div>
                )}

                <Alert className={`${badgeSemantico.attention} border`}>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs leading-relaxed">
                    A mesma pessoa não deve ser considerada simultaneamente como mão de obra da produção
                    e como custo fixo administrativo.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </CollapsibleContent>
          </Card>
        )}
      </Collapsible>
    </>
  );
}
