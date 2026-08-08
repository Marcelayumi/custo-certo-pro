import { Button } from '@/components/ui/button';
import { AssistenteImportacao } from '@/components/importacao/AssistenteImportacao';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import type { CatalogoDetectado } from '@/lib/importacao/lote/statusIngredienteRevisao';
import type { SugestaoImportarIngredientes } from '@/lib/importacao/lote/statusIngredienteRevisao';

type OrientacaoIngredientesAntesFichasProps = {
  sugestao: SugestaoImportarIngredientes;
  catalogoDetectado?: CatalogoDetectado | null;
  onImportarIngredientesPrimeiro: () => void;
  onContinuarComFichas: () => void;
};

/**
 * Fallback quando o arquivo NÃO trouxe base de ingredientes.
 * Não bloqueia — o usuário pode seguir com as fichas.
 */
export function OrientacaoIngredientesAntesFichas({
  sugestao,
  catalogoDetectado,
  onImportarIngredientesPrimeiro,
  onContinuarComFichas,
}: OrientacaoIngredientesAntesFichasProps) {
  return (
    <div className="space-y-5">
      <AssistenteImportacao
        semantico="attention"
        mensagem={[
          'Suas fichas foram lidas com sucesso.',
          'Há um caminho mais rápido antes de revisar tudo.',
        ]}
      />

      <div className="space-y-3 rounded-lg border bg-muted/20 px-4 py-5">
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <IconeStatusImportacao nivel="atencao" />
          Antes de importar suas fichas técnicas
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Encontramos{' '}
          <strong className="text-foreground">
            {sugestao.totalFichas} ficha{sugestao.totalFichas === 1 ? '' : 's'} técnica
            {sugestao.totalFichas === 1 ? '' : 's'}
          </strong>{' '}
          e{' '}
          <strong className="text-foreground">
            {sugestao.totalIngredientesUnicos} ingrediente
            {sugestao.totalIngredientesUnicos === 1 ? '' : 's'} diferente
            {sugestao.totalIngredientesUnicos === 1 ? '' : 's'}
          </strong>
          .
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Para deixar esse processo mais rápido, recomendamos importar primeiro sua lista de
          ingredientes com os preços de compra.
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Dessa forma, o CustoCerto consegue reconhecer e vincular automaticamente os ingredientes
          utilizados nas receitas.
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Você pode continuar com as fichas agora. Porém, para cada ingrediente que ainda não
          estiver cadastrado, será necessário{' '}
          <strong className="text-foreground">
            informar manualmente os dados de compra durante a importação
          </strong>
          .
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Não se preocupe: ingredientes que ainda não existirem poderão ser cadastrados sem sair do
          processo de importação.
        </p>

        {catalogoDetectado ? (
          <div className="rounded-md border border-dashed bg-background/70 px-3 py-2 text-sm space-y-1">
            <p className="font-medium text-foreground">
              Encontramos uma possível lista de ingredientes neste arquivo.
            </p>
            <p className="text-xs text-muted-foreground">
              Aba &quot;{catalogoDetectado.nomeAba}&quot; em {catalogoDetectado.nomeArquivo}.
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground leading-relaxed">
            Se sua planilha possui uma aba com ingredientes, preços ou compras, recomendamos
            importá-la primeiro. Se precisar consultar valores, deixe sua planilha original aberta.
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onContinuarComFichas}>
          Continuar com as fichas
        </Button>
        <Button type="button" onClick={onImportarIngredientesPrimeiro}>
          Importar ingredientes primeiro
        </Button>
      </div>
    </div>
  );
}
