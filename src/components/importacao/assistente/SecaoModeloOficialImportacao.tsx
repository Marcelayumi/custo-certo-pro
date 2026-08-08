import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  baixarPlanilhaModeloFichasTecnicas,
  baixarPlanilhaModeloInsumos,
  baixarPlanilhaModeloOficialCustoCerto,
} from '@/lib/importacao/modeloPlanilha';

type SecaoModeloOficialImportacaoProps = {
  className?: string;
};

export function SecaoModeloOficialImportacao({ className }: SecaoModeloOficialImportacaoProps) {
  return (
    <details className={className}>
      <summary className="cursor-pointer list-none rounded-lg border bg-muted/20 px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/30">
        Modelo Oficial do CustoCerto
        <span className="ml-2 text-xs font-normal text-muted-foreground">(opcional)</span>
      </summary>
      <div className="mt-2 space-y-3 rounded-lg border px-4 py-3">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Caso suas planilhas não estejam organizadas, recomendamos utilizar nossos modelos
          oficiais. Eles já possuem as colunas necessárias para uma importação mais rápida e
          precisa.
        </p>
        <div>
          <p className="text-xs font-medium text-foreground mb-1.5">Abas sugeridas</p>
          <ul className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
            {[
              'Ingredientes',
              'Embalagens',
              'Bases para Produção',
              'Fichas Técnicas',
              'Produtos (opcional)',
            ].map((aba) => (
              <li key={aba} className="rounded-full border bg-background px-2.5 py-0.5">
                {aba}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => baixarPlanilhaModeloInsumos()}
          >
            <Download size={14} className="mr-2" />
            Modelo de Ingredientes
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => baixarPlanilhaModeloFichasTecnicas()}
          >
            <Download size={14} className="mr-2" />
            Modelo de Fichas Técnicas
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => baixarPlanilhaModeloOficialCustoCerto()}
          >
            <Download size={14} className="mr-2" />
            Modelo completo (todas as abas)
          </Button>
        </div>
      </div>
    </details>
  );
}
