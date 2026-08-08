import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import {
  LABEL_BASE_PRODUCAO,
  LABEL_PRODUTO,
  LABEL_PRODUTO_REVENDA,
} from '@/lib/products/productTypePresentation';

/**
 * Ajuda educativa sobre tipo/categoria de produto.
 * Somente leitura — não altera cadastro nem importação.
 */
export function AjudaClassificacaoProduto({ className }: { className?: string }) {
  const [aberto, setAberto] = useState(false);

  return (
    <Collapsible open={aberto} onOpenChange={setAberto} className={className}>
      <div className="rounded-lg border bg-muted/20">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium text-foreground"
          >
            <span>Está com dúvida sobre a categoria?</span>
            <ChevronDown
              size={16}
              className={cn('shrink-0 text-muted-foreground transition-transform', aberto && 'rotate-180')}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="space-y-4 border-t px-4 py-3 text-sm">
            <BlocoTipo
              titulo={LABEL_PRODUTO}
              explicacao="Você produz e vende ao cliente."
              exemplos={['Bolos', 'Brigadeiros', 'Coxinhas', 'Hambúrgueres']}
            />
            <BlocoTipo
              titulo={LABEL_BASE_PRODUCAO}
              explicacao="Você produz para utilizar em outras receitas."
              exemplos={['Massa', 'Recheio', 'Molho', 'Creme', 'Caldo']}
            />
            <BlocoTipo
              titulo={LABEL_PRODUTO_REVENDA}
              explicacao="Você compra pronto e apenas revende."
              exemplos={['Refrigerante', 'Água', 'Bombom', 'Salgadinho']}
            />
            <BlocoTipo
              titulo="Outros"
              explicacao="Use apenas quando nenhuma categoria se encaixar."
              exemplos={[]}
            />

            <div className="rounded-md border bg-background/80 px-3 py-2.5 space-y-1.5 text-xs">
              <p className="font-medium text-foreground">Resumo rápido</p>
              <p className="text-muted-foreground">
                Você prepara e vende? → <span className="text-foreground font-medium">{LABEL_PRODUTO}</span>
              </p>
              <p className="text-muted-foreground">
                Você prepara para utilizar em outras receitas? →{' '}
                <span className="text-foreground font-medium">{LABEL_BASE_PRODUCAO}</span>
              </p>
              <p className="text-muted-foreground">
                Você compra pronto para revender? →{' '}
                <span className="text-foreground font-medium">{LABEL_PRODUTO_REVENDA}</span>
              </p>
            </div>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

function BlocoTipo({
  titulo,
  explicacao,
  exemplos,
}: {
  titulo: string;
  explicacao: string;
  exemplos: string[];
}) {
  return (
    <div className="space-y-1">
      <p className="font-semibold text-foreground">{titulo}</p>
      <p className="text-muted-foreground text-xs leading-relaxed">{explicacao}</p>
      {exemplos.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Exemplos: {exemplos.join(' · ')}
        </p>
      ) : null}
    </div>
  );
}
