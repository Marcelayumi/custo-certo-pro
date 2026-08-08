import { Button } from '@/components/ui/button';
import {
  PASSO_LISTA_INGREDIENTES,
  TEXTO_MOSTRAR_MENOS_INSUMOS,
  textoMostrarMaisInsumos,
  textoMostrandoInsumos,
  type ListaProgressiva,
} from '@/lib/ui/listaProgressiva';
import { cn } from '@/lib/utils';

type ControleListaInsumosExpansivelProps = {
  lista: ListaProgressiva<unknown>;
  tipo: 'ingredientes' | 'embalagens';
  onExpandir: () => void;
  onRecolher: () => void;
  incremento?: number;
  className?: string;
};

export function ControleListaInsumosExpansivel({
  lista,
  tipo,
  onExpandir,
  onRecolher,
  incremento = PASSO_LISTA_INGREDIENTES,
  className,
}: ControleListaInsumosExpansivelProps) {
  if (!lista.precisaControle) return null;

  return (
    <div className={cn('flex flex-col items-center gap-2 pt-2', className)}>
      <p className="text-xs text-muted-foreground">
        {textoMostrandoInsumos(lista.mostrando, lista.total, tipo)}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={lista.tudoVisivel ? onRecolher : onExpandir}
      >
        {lista.tudoVisivel ? TEXTO_MOSTRAR_MENOS_INSUMOS : textoMostrarMaisInsumos(lista.restante, tipo, incremento)}
      </Button>
    </div>
  );
}
