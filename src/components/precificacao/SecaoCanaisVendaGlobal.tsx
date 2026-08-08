import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Store } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useTenantId } from '@/lib/auth/tenantScope';
import { canaisVendaApiQueryKey } from '@/lib/canais/queryKeys';
import { invalidarCachesCanaisVenda } from '@/lib/canais/invalidarCacheCanais';
import { formatarTaxaCanal } from '@/lib/canais/canalVendaCalculo';
import { CLASSE_TITULO_SECAO_PRECIFICACAO } from '@/lib/precificacao/painelPrecificacao';
import { createCanalVenda, fetchCanaisVenda, updateCanalVenda } from '@/services/api/canalVendaService';
import {
  canalReferenciaSemTaxa,
  numeroApi,
  ROTULOS_TIPO_CANAL,
  type CanalVendaApi,
  type TipoCanalVendaApi,
} from '@/types/canalVenda';
import { cn } from '@/lib/utils';

const TIPOS_CANAL: TipoCanalVendaApi[] = [
  'BALCAO',
  'IFOOD',
  'WHATSAPP',
  'DELIVERY',
  'REVENDA',
  'OUTRO',
];

const TEXTO_EXPLICATIVO_CANAIS = [
  'Configure aqui as taxas cobradas pelos seus canais de venda, como iFood, cartão, delivery e marketplaces.',
  'O CustoCerto utilizará automaticamente essas configurações para calcular os preços sugeridos de todos os produtos.',
] as const;

type FormularioCanalGlobal = {
  canalId?: string;
  tipo: TipoCanalVendaApi;
  nome: string;
  taxaPercentual: number;
  taxaFixa: number;
  ativo: boolean;
  version: number | null;
};

function canalParaFormulario(canal: CanalVendaApi): FormularioCanalGlobal {
  return {
    canalId: canal.id,
    tipo: canal.tipo,
    nome: canal.nome,
    taxaPercentual: numeroApi(canal.taxaPercentual),
    taxaFixa: numeroApi(canal.taxaFixa),
    ativo: canal.ativo,
    version: canal.version,
  };
}

function formularioVazio(): FormularioCanalGlobal {
  return {
    tipo: 'OUTRO',
    nome: '',
    taxaPercentual: 0,
    taxaFixa: 0,
    ativo: true,
    version: null,
  };
}

function obterUltimaAlteracao(canais: CanalVendaApi[]): string | null {
  if (canais.length === 0) return null;
  const maisRecente = canais.reduce((atual, canal) => {
    const dataAtual = new Date(canal.atualizadoEm).getTime();
    const dataMaisRecente = new Date(atual.atualizadoEm).getTime();
    return dataAtual > dataMaisRecente ? canal : atual;
  });
  return format(new Date(maisRecente.atualizadoEm), 'dd/MM/yyyy', { locale: ptBR });
}

function descricaoTaxaCanal(canal: CanalVendaApi): string {
  if (canalReferenciaSemTaxa(canal)) return 'Sem taxas';
  const formatado = formatarTaxaCanal(numeroApi(canal.taxaPercentual), numeroApi(canal.taxaFixa));
  return formatado === 'Sem taxa' ? 'Sem taxas' : formatado;
}

export function SecaoCanaisVendaGlobal() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [modoNovo, setModoNovo] = useState(false);
  const [formulario, setFormulario] = useState<FormularioCanalGlobal>(formularioVazio());
  const [expandido, setExpandido] = useState(true);
  const estadoInicialAplicado = useRef(false);

  const { data: canais = [], isLoading, isError, refetch } = useQuery({
    queryKey: canaisVendaApiQueryKey(tenantId ?? '__no-tenant__'),
    queryFn: ({ signal }) => fetchCanaisVenda(signal),
    enabled: !!tenantId,
  });

  const salvarMutation = useMutation({
    mutationFn: async (estado: FormularioCanalGlobal) => {
      const payload = {
        tipo: estado.tipo,
        nome: estado.nome.trim() || ROTULOS_TIPO_CANAL[estado.tipo],
        taxaPercentual: estado.taxaPercentual,
        taxaFixa: estado.taxaFixa,
        ativo: estado.ativo,
      };
      if (modoNovo) {
        return createCanalVenda(payload);
      }
      if (!estado.canalId) throw new Error('Canal inválido');
      return updateCanalVenda(estado.canalId, {
        ...payload,
        version: estado.version ?? undefined,
      });
    },
    onSuccess: async () => {
      toast.success(modoNovo ? 'Canal adicionado com sucesso.' : 'Taxas do canal atualizadas.');
      setDialogAberto(false);
      if (tenantId) {
        await invalidarCachesCanaisVenda(queryClient, tenantId);
      }
    },
    onError: () => {
      toast.error('Não foi possível salvar o canal. Tente novamente.');
    },
  });

  const abrirEdicao = (canal: CanalVendaApi) => {
    setModoNovo(false);
    setFormulario(canalParaFormulario(canal));
    setDialogAberto(true);
  };

  const abrirNovo = () => {
    setModoNovo(true);
    setFormulario(formularioVazio());
    setDialogAberto(true);
  };

  const canaisAtivos = canais.filter((canal) => canal.ativo);
  const ultimaAlteracao = obterUltimaAlteracao(canaisAtivos);
  const canalDestaque = canaisAtivos[0];
  const canaisRestantes = Math.max(0, canaisAtivos.length - 1);
  const possuiCanais = canaisAtivos.length > 0;

  useEffect(() => {
    if (isLoading || estadoInicialAplicado.current) return;
    estadoInicialAplicado.current = true;
    setExpandido(!possuiCanais);
  }, [isLoading, possuiCanais]);

  return (
    <>
      <Collapsible open={expandido} onOpenChange={setExpandido}>
        <section className="overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="flex w-full items-stretch text-left transition-colors duration-200 hover:bg-muted/20"
            >
              <div className="min-w-0 flex-1 px-5 py-4 sm:px-6">
                <h2 className={cn(CLASSE_TITULO_SECAO_PRECIFICACAO, 'flex items-center gap-2')}>
                  <Store size={20} className="text-primary" />
                  Canais de Venda
                </h2>

                <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">
                  {TEXTO_EXPLICATIVO_CANAIS.map((paragrafo) => (
                    <p key={paragrafo}>{paragrafo}</p>
                  ))}
                </div>

                {!expandido && possuiCanais && (
                  <div className="mt-3 space-y-1 border-t border-border/50 pt-3">
                    <p className="text-sm font-medium text-foreground">
                      {canaisAtivos.length}{' '}
                      {canaisAtivos.length === 1 ? 'canal configurado' : 'canais configurados'}
                    </p>
                    {ultimaAlteracao && (
                      <p className="text-xs text-muted-foreground">
                        Última alteração: {ultimaAlteracao}
                      </p>
                    )}
                    {canalDestaque && (
                      <div className="space-y-0.5 pt-1">
                        <p className="text-sm text-foreground">{canalDestaque.nome}</p>
                        <p className="text-xs text-muted-foreground">
                          {descricaoTaxaCanal(canalDestaque)}
                        </p>
                        {canaisRestantes > 0 && (
                          <p className="text-xs text-muted-foreground">
                            +{canaisRestantes}{' '}
                            {canaisRestantes === 1 ? 'canal configurado' : 'canais configurados'}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center px-4 text-muted-foreground">
                {expandido ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </div>
            </button>
          </CollapsibleTrigger>

          <CollapsibleContent className="overflow-hidden transition-all duration-200 ease-in-out">
            <div className="space-y-3 border-t border-neutral-surface-foreground/15 bg-muted/15 px-5 py-4 sm:px-6">
              {isLoading && (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              )}

              {isError && (
                <div className="space-y-2">
                  <p className="text-sm text-destructive">Não foi possível carregar os canais.</p>
                  <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
                    Tentar novamente
                  </Button>
                </div>
              )}

              {!isLoading && !isError && (
                <div className="divide-y divide-border rounded-lg border bg-background">
                  {canaisAtivos.map((canal) => {
                    const somenteReferencia = canalReferenciaSemTaxa(canal);
                    return (
                      <div
                        key={canal.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-medium">{canal.nome}</p>
                          <p className="text-sm text-muted-foreground">{descricaoTaxaCanal(canal)}</p>
                        </div>
                        {!somenteReferencia && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                            onClick={() => abrirEdicao(canal)}
                          >
                            Editar
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <Button type="button" variant="outline" size="sm" onClick={abrirNovo}>
                <Plus size={16} className="mr-2" />
                Adicionar canal
              </Button>
            </div>
          </CollapsibleContent>
        </section>
      </Collapsible>

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{modoNovo ? 'Adicionar canal' : 'Editar taxas do canal'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select
                value={formulario.tipo}
                onValueChange={(valor) =>
                  setFormulario((prev) => ({
                    ...prev,
                    tipo: valor as TipoCanalVendaApi,
                    nome:
                      valor === 'OUTRO'
                        ? prev.nome
                        : ROTULOS_TIPO_CANAL[valor as TipoCanalVendaApi],
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_CANAL.map((tipo) => (
                    <SelectItem key={tipo} value={tipo}>
                      {ROTULOS_TIPO_CANAL[tipo]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Nome do canal</Label>
              <Input
                value={formulario.nome}
                onChange={(e) => setFormulario((prev) => ({ ...prev, nome: e.target.value }))}
                placeholder={ROTULOS_TIPO_CANAL[formulario.tipo]}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Comissão / taxa (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={99.99}
                  step={0.01}
                  value={formulario.taxaPercentual}
                  onChange={(e) =>
                    setFormulario((prev) => ({
                      ...prev,
                      taxaPercentual: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Taxa fixa</Label>
                <InputMoeda
                  value={formulario.taxaFixa}
                  onChange={(valor) => setFormulario((prev) => ({ ...prev, taxaFixa: valor }))}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setDialogAberto(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => void salvarMutation.mutate(formulario)}
              disabled={salvarMutation.isPending}
            >
              {salvarMutation.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
