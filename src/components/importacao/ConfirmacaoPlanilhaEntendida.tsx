import { Button } from '@/components/ui/button';
import { AssistenteImportacao } from '@/components/importacao/AssistenteImportacao';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import type { AnaliseEstruturaWorkbook } from '@/lib/importacao/lote/analisarEstruturaWorkbook';

type ConfirmacaoPlanilhaEntendidaProps = {
  analise: AnaliseEstruturaWorkbook;
  onContinuar: () => void;
  onEscolherOutraBase?: () => void;
  modoAmbiguo?: boolean;
  onConfirmarCandidato?: (indiceCatalogo: number) => void;
};

export function ConfirmacaoPlanilhaEntendida({
  analise,
  onContinuar,
  modoAmbiguo = false,
  onConfirmarCandidato,
}: ConfirmacaoPlanilhaEntendidaProps) {
  const { contagens, catalogos } = analise;

  if (modoAmbiguo) {
    return (
      <div className="space-y-5">
        <AssistenteImportacao
          semantico="attention"
          mensagem={[
            'Encontramos uma tabela que parece conter seus ingredientes e preços de compra.',
            'Confirme antes de continuarmos.',
          ]}
        />
        <div className="space-y-3 rounded-lg border bg-muted/20 px-4 py-5">
          <h2 className="text-lg font-semibold text-foreground">
            Qual destas abas contém seus ingredientes e preços de compra?
          </h2>
          <ul className="space-y-2">
            {catalogos.map((c, idx) => (
              <li key={`${c.nomeAba}-${idx}`}>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-start h-auto py-3"
                  onClick={() => onConfirmarCandidato?.(idx)}
                >
                  <span className="text-left">
                    <span className="block font-medium">{c.nomeAba}</span>
                    <span className="block text-xs text-muted-foreground">
                      {c.qtdLinhas ?? c.planilha.linhas.length} linhas · {c.cabecalhos.slice(0, 4).join(', ')}
                      {c.cabecalhos.length > 4 ? '…' : ''}
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Se nenhuma for a base de ingredientes, você pode continuar só com as fichas e cadastrar
            os dados de compra depois.
          </p>
        </div>
        <div className="flex justify-end">
          <Button type="button" variant="ghost" onClick={onContinuar}>
            Continuar sem usar base
          </Button>
        </div>
      </div>
    );
  }

  const temIng = contagens.ingredientes > 0;
  const temEmb = contagens.embalagens > 0;
  const temFichas = contagens.fichas > 0;

  return (
    <div className="space-y-5">
      <AssistenteImportacao
        semantico="positive"
        mensagem={[
          'Entendemos sua planilha.',
          'Vamos importar na ordem certa para facilitar o restante.',
        ]}
      />

      <div className="space-y-3 rounded-lg border bg-muted/20 px-4 py-5">
        <h2 className="text-lg font-semibold text-foreground">Entendemos sua planilha</h2>
        <p className="text-sm text-muted-foreground">Encontramos neste arquivo:</p>
        <ul className="space-y-1.5 text-sm">
          {temIng ? (
            <li className="flex items-center gap-2 text-positive-surface-foreground">
              <IconeStatusImportacao nivel="ok" size={14} />
              Base de ingredientes
            </li>
          ) : null}
          {temEmb ? (
            <li className="flex items-center gap-2 text-positive-surface-foreground">
              <IconeStatusImportacao nivel="ok" size={14} />
              Embalagens
            </li>
          ) : null}
          {temFichas ? (
            <li className="flex items-center gap-2 text-positive-surface-foreground">
              <IconeStatusImportacao nivel="ok" size={14} />
              Fichas técnicas
            </li>
          ) : null}
        </ul>

        <div className="flex flex-wrap gap-4 pt-1 text-sm font-medium text-foreground">
          {temIng ? (
            <span>
              {contagens.ingredientes} ingrediente
              {contagens.ingredientes === 1 ? '' : 's'}
            </span>
          ) : null}
          {temEmb ? (
            <span>
              {contagens.embalagens} embalagem
              {contagens.embalagens === 1 ? '' : 'ns'}
            </span>
          ) : null}
          {temFichas ? (
            <span>
              {contagens.fichas} ficha{contagens.fichas === 1 ? '' : 's'} técnica
              {contagens.fichas === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground pt-1">
          Ótimo! Vamos importar primeiro seus ingredientes e dados de compra. Depois utilizaremos
          essas informações para vincular automaticamente os ingredientes às fichas técnicas.
        </p>
      </div>

      <div className="flex justify-end">
        <Button type="button" onClick={onContinuar}>
          Continuar
        </Button>
      </div>
    </div>
  );
}
