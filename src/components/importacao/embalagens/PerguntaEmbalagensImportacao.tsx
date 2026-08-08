import { Button } from '@/components/ui/button';
import { AssistenteImportacao } from '@/components/importacao/AssistenteImportacao';

type PerguntaEmbalagensImportacaoProps = {
  onSim: () => void;
  onNao: () => void;
  onCancelar: () => void;
  temPalavrasSalvas?: boolean;
};

export function PerguntaEmbalagensImportacao({
  onSim,
  onNao,
  onCancelar,
  temPalavrasSalvas,
}: PerguntaEmbalagensImportacaoProps) {
  return (
    <div className="space-y-4">
      <AssistenteImportacao
        mensagem={
          temPalavrasSalvas
            ? [
                'Utilizando as configurações de embalagens já cadastradas para sua empresa.',
                'Sua planilha possui embalagens cadastradas?',
              ]
            : [
                'Antes de analisar, preciso saber uma coisa.',
                'Sua planilha possui embalagens cadastradas?',
              ]
        }
      />

      <div className="space-y-2 rounded-lg border bg-muted/20 px-4 py-3">
        <h3 className="text-base font-semibold text-foreground">
          Sua planilha possui embalagens cadastradas?
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Embalagens são os itens que acompanham o produto na venda, como potes, caixas, tampas,
          etiquetas e sacolas.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 justify-end">
        <Button type="button" variant="ghost" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="button" variant="outline" onClick={onNao}>
          Não
        </Button>
        <Button type="button" onClick={onSim}>
          Sim
        </Button>
      </div>
    </div>
  );
}
