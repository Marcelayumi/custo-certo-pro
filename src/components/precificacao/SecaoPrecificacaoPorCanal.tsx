import { useEffect, useState } from 'react';

import { Store } from 'lucide-react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { Card, CardContent } from '@/components/ui/card';

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

import {

  Dialog,

  DialogContent,

  DialogFooter,

  DialogHeader,

  DialogTitle,

} from '@/components/ui/dialog';

import { InputMoeda } from '@/components/ui/InputMoeda';

import { Label } from '@/components/ui/label';

import { Skeleton } from '@/components/ui/skeleton';

import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';

import { useTenantId } from '@/lib/auth/tenantScope';

import { produtoPrecosCanalQueryKey } from '@/lib/canais/queryKeys';

import { invalidarCachesCanaisVenda } from '@/lib/canais/invalidarCacheCanais';

import { calcularMargemLiquidaCanal, calcularPrecoSugeridoCanal } from '@/lib/canais/saudeCanalPrecificacao';

import { CardCanalPrecificacaoMonitor } from '@/components/precificacao/CardCanalPrecificacaoMonitor';

import { salvarProdutoPrecoCanal } from '@/services/api';

import { fetchProdutoPrecosCanal } from '@/services/api/produtoPrecoCanalService';

import { numeroApi, type ProdutoPrecoCanalItemApi } from '@/types/canalVenda';



type SecaoPrecificacaoPorCanalProps = {

  aberta: boolean;

  onAbertaChange: (aberta: boolean) => void;

  produtoId: string;

  /** Preço recomendado pelo CustoCerto — base para sugerir preços de canal. */

  precoRecomendadoBase: number;

  /** Custo unitário atual do produto — usado no monitor de saúde. */

  custoUnitario: number;

};



type FormularioPrecoUtilizado = {

  canalId: string;

  precoUtilizado: number;

  precoVersion: number | null;

};



export function SecaoPrecificacaoPorCanal({

  aberta,

  onAbertaChange,

  produtoId,

  precoRecomendadoBase,

  custoUnitario,

}: SecaoPrecificacaoPorCanalProps) {

  const tenantId = useTenantId();

  const queryClient = useQueryClient();

  const [dialogAberto, setDialogAberto] = useState(false);

  const [formulario, setFormulario] = useState<FormularioPrecoUtilizado | null>(null);

  const [itemEmEdicao, setItemEmEdicao] = useState<ProdutoPrecoCanalItemApi | null>(null);



  const precoBaseEfetivo = precoRecomendadoBase > 0 ? precoRecomendadoBase : 0;



  const { data, isLoading, isError, refetch } = useQuery({

    queryKey: produtoPrecosCanalQueryKey(tenantId ?? '__no-tenant__', produtoId, precoBaseEfetivo),

    queryFn: ({ signal }) => fetchProdutoPrecosCanal(produtoId, precoBaseEfetivo || undefined, signal),

    enabled: !!tenantId && !!produtoId && aberta,

  });



  const salvarMutation = useMutation({

    mutationFn: async (estado: FormularioPrecoUtilizado) => {

      const precoPersonalizado = estado.precoUtilizado > 0 ? estado.precoUtilizado : null;

      return salvarProdutoPrecoCanal(produtoId, estado.canalId, {

        precoBase: precoBaseEfetivo,

        precoPersonalizado,

        version: estado.precoVersion ?? undefined,

      });

    },

    onSuccess: async () => {

      toast.success('Preço praticado salvo com sucesso.');

      setDialogAberto(false);

      setFormulario(null);

      setItemEmEdicao(null);

      if (tenantId) {

        await invalidarCachesCanaisVenda(queryClient, tenantId, produtoId);

      }

    },

    onError: () => {

      toast.error('Não foi possível salvar o preço. Tente novamente.');

    },

  });



  useEffect(() => {

    if (!dialogAberto) {

      setFormulario(null);

      setItemEmEdicao(null);

    }

  }, [dialogAberto]);



  const abrirEdicaoPreco = (item: ProdutoPrecoCanalItemApi) => {

    const precoUtilizado = item.precoSalvo != null ? numeroApi(item.precoSalvo) : 0;

    setItemEmEdicao(item);

    setFormulario({

      canalId: item.canal.id,

      precoUtilizado,

      precoVersion: item.version,

    });

    setDialogAberto(true);

  };



  const atualizarPrecoCanal = (item: ProdutoPrecoCanalItemApi, precoSugerido: number) => {

    void salvarMutation.mutateAsync({

      canalId: item.canal.id,

      precoUtilizado: precoSugerido,

      precoVersion: item.version,

    });

  };



  const precoSugeridoDialogo =

    itemEmEdicao != null

      ? calcularPrecoSugeridoCanal(

          precoBaseEfetivo,

          numeroApi(itemEmEdicao.canal.taxaPercentual),

          numeroApi(itemEmEdicao.canal.taxaFixa),

        )

      : 0;



  const margemRealDialogo =

    formulario && itemEmEdicao && formulario.precoUtilizado > 0

      ? calcularMargemLiquidaCanal(

          formulario.precoUtilizado,

          custoUnitario,

          numeroApi(itemEmEdicao.canal.taxaPercentual),

          numeroApi(itemEmEdicao.canal.taxaFixa),

        )

      : null;



  return (

    <>

      <Collapsible open={aberta} onOpenChange={onAbertaChange}>

        <CollapsibleTrigger asChild>

          <Button type="button" variant="outline" className="w-full justify-between font-medium h-9">

            <span className="flex items-center gap-2">

              <Store size={16} />

              {aberta ? '▲ Preços por Canal' : '▼ Preços por Canal'}

            </span>

          </Button>

        </CollapsibleTrigger>

        <CollapsibleContent className="pt-4 space-y-4">

          <p className="text-sm text-muted-foreground">

            O CustoCerto monitora continuamente a saúde dos seus preços em cada canal. Os valores

            sugeridos são recalculados automaticamente quando o custo do produto muda. O preço que

            você praticar nunca é alterado sem a sua confirmação.

          </p>



          <Card>

            <CardContent className="pt-5 space-y-4">

              <div className="space-y-1">

                <p className="text-sm font-medium text-muted-foreground">

                  Preço recomendado pelo CustoCerto

                </p>

                <p className="text-2xl font-bold">

                  {precoBaseEfetivo > 0 ? formatarMoeda(precoBaseEfetivo) : '—'}

                </p>

                {precoBaseEfetivo <= 0 && (

                  <p className="text-xs text-muted-foreground">

                    Calcule o custo do produto para obter o preço recomendado e sugerir os canais.

                  </p>

                )}

              </div>



              {isLoading && (

                <div className="space-y-2">

                  <Skeleton className="h-16 w-full" />

                  <Skeleton className="h-16 w-full" />

                </div>

              )}



              {isError && (

                <div className="space-y-2">

                  <p className="text-sm text-destructive">Não foi possível carregar os preços por canal.</p>

                  <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>

                    Tentar novamente

                  </Button>

                </div>

              )}



              {data && (

                <div className="space-y-3">

                  {data.itens.map((item) => (

                    <CardCanalPrecificacaoMonitor

                      key={item.canal.id}

                      item={item}

                      precoRecomendadoBase={precoBaseEfetivo}

                      custoUnitario={custoUnitario}

                      desabilitado={precoBaseEfetivo <= 0}

                      salvando={salvarMutation.isPending}

                      onEditar={() => abrirEdicaoPreco(item)}

                      onAtualizarPreco={(precoSugerido) => atualizarPrecoCanal(item, precoSugerido)}

                    />

                  ))}

                </div>

              )}

            </CardContent>

          </Card>

        </CollapsibleContent>

      </Collapsible>



      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>

        <DialogContent className="max-w-md">

          <DialogHeader>

            <DialogTitle>

              {itemEmEdicao ? `Preço praticado no canal — ${itemEmEdicao.canal.nome}` : 'Preço praticado no canal'}

            </DialogTitle>

          </DialogHeader>



          {formulario && itemEmEdicao && (

            <div className="space-y-4">

              <div className="grid grid-cols-2 gap-3 text-sm">

                <div>

                  <p className="text-muted-foreground text-xs">Preço recomendado do canal</p>

                  <p className="font-semibold">{formatarMoeda(precoSugeridoDialogo)}</p>

                </div>

                <div>

                  <p className="text-muted-foreground text-xs">Preço recomendado</p>

                  <p className="font-semibold">{formatarMoeda(precoBaseEfetivo)}</p>

                </div>

              </div>



              <div className="space-y-2">

                <Label>Preço praticado no canal</Label>

                <InputMoeda

                  value={formulario.precoUtilizado}

                  onChange={(valor) =>

                    setFormulario((prev) => prev && { ...prev, precoUtilizado: valor })

                  }

                />

                <p className="text-xs text-muted-foreground">

                  Deixe zerado para não informar um preço praticado neste canal.

                </p>

              </div>



              {margemRealDialogo != null && formulario.precoUtilizado > 0 && (

                <p className="text-sm text-muted-foreground">

                  Margem líquida estimada:{' '}

                  <span className="font-medium text-foreground">

                    {formatarPorcentagem(margemRealDialogo)}

                  </span>

                </p>

              )}



              <Button

                type="button"

                variant="ghost"

                size="sm"

                className="text-xs h-8 px-0 text-primary hover:text-primary"

                onClick={() =>

                  setFormulario((prev) =>

                    prev ? { ...prev, precoUtilizado: precoSugeridoDialogo } : prev,

                  )

                }

              >

                Usar preço sugerido ({formatarMoeda(precoSugeridoDialogo)})

              </Button>

            </div>

          )}



          <DialogFooter className="gap-2 sm:gap-0">

            <Button type="button" variant="outline" onClick={() => setDialogAberto(false)}>

              Cancelar

            </Button>

            <Button

              type="button"

              onClick={() => formulario && void salvarMutation.mutate(formulario)}

              disabled={!formulario || salvarMutation.isPending || precoBaseEfetivo <= 0}

            >

              {salvarMutation.isPending ? 'Salvando...' : 'Salvar'}

            </Button>

          </DialogFooter>

        </DialogContent>

      </Dialog>

    </>

  );

}


