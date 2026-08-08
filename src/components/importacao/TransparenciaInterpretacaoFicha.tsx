import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import {
  ESCOPO_IMPORTACAO_FICHAS,
  montarTransparenciaFicha,
  rendimentoEfetivoParaCard,
  type InterpretacaoEstruturaReceita,
} from '@/lib/importacao/lote/interpretarEstruturaReceita';
import type { FichaLoteCard } from '@/lib/importacao/lote/tiposLote';
import { cn } from '@/lib/utils';

type EscopoImportacaoFichasProps = {
  className?: string;
};

/** Comunicação clara do escopo — antes/durante a revisão de fichas. */
export function EscopoImportacaoFichas({ className }: EscopoImportacaoFichasProps) {
  return (
    <div className={cn('space-y-3 rounded-lg border bg-muted/15 px-4 py-3', className)}>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-foreground">{ESCOPO_IMPORTACAO_FICHAS.titulo}</h3>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {ESCOPO_IMPORTACAO_FICHAS.introducao}
        </p>
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed border-t pt-2">
        {ESCOPO_IMPORTACAO_FICHAS.naoCopiarCalculados}
      </p>
      <div className="space-y-1 border-t pt-2">
        <p className="text-xs font-medium text-foreground">
          {ESCOPO_IMPORTACAO_FICHAS.configurarDepoisTitulo}
        </p>
        <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-0.5">
          {ESCOPO_IMPORTACAO_FICHAS.itensConfigurarDepois.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

type TransparenciaInterpretacaoFichaProps = {
  card: FichaLoteCard;
  className?: string;
  onConfirmarRendimento?: (valor: number) => void;
};

export function TransparenciaInterpretacaoFicha({
  card,
  className,
  onConfirmarRendimento,
}: TransparenciaInterpretacaoFichaProps) {
  const interpretacao: InterpretacaoEstruturaReceita = card.interpretacao ?? {
    rendimento: null,
    tempoPreparoMinutos: null,
    modoProducao: 'indefinido',
    custosIndiretosDetectados: [],
    maoDeObraDetectada: false,
    valoresReferencia: [],
    embalagensExtras: [],
  };
  const rend = rendimentoEfetivoParaCard(interpretacao, card.rendimentoConfirmado);
  const tempo =
    card.tempoPreparoConfirmado ??
    (interpretacao.tempoPreparoMinutos &&
    interpretacao.tempoPreparoMinutos.confianca !== 'baixa'
      ? interpretacao.tempoPreparoMinutos.valor
      : null);

  const transparencia = montarTransparenciaFicha({
    nomeProduto: card.nomeProduto,
    qtdIngredientes: card.quantidadeIngredientes,
    qtdEmbalagens: card.quantidadeEmbalagens,
    rendimento: rend.valor,
    modoProducao: rend.modo,
    tempoMinutos: tempo,
    interpretacao,
  });

  return (
    <div className={cn('space-y-3 rounded-md border bg-background/80 px-3 py-3', className)}>
      <p className="text-sm font-semibold text-foreground">{transparencia.tituloInterpretacao}</p>

      <SecaoTransparencia titulo="O que será importado" itens={transparencia.oQueSeraImportado} />

      {rend.precisaConfirmar ? (
        <div className="rounded-md border border-attention-surface-foreground/30 bg-attention-surface/15 px-3 py-2 space-y-2">
          <p className="text-xs font-medium text-attention-surface-foreground">
            Precisamos confirmar o rendimento desta receita
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            O rendimento informa quantas unidades, porções ou produtos são obtidos com esta receita.
          </p>
          {rend.valor != null && onConfirmarRendimento ? (
            <button
              type="button"
              className="text-xs font-medium text-primary underline-offset-2 hover:underline"
              onClick={() => onConfirmarRendimento(rend.valor!)}
            >
              Confirmar {rend.valor} unidade{rend.valor === 1 ? '' : 's'}
            </button>
          ) : null}
        </div>
      ) : rend.valor != null ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <IconeStatusImportacao nivel="ok" size={12} />
          <span className="text-foreground">
            Rendimento identificado: {rend.valor} unidade{rend.valor === 1 ? '' : 's'}
            {rend.modo === 'lote' ? ' (produção em lote)' : null}
            {rend.modo === 'unitaria' ? ' (produção unitária)' : null}
          </span>
          {onConfirmarRendimento ? (
            <label className="inline-flex items-center gap-1 text-muted-foreground">
              Editar
              <input
                type="number"
                min={1}
                className="w-16 rounded border bg-background px-1 py-0.5 text-foreground"
                defaultValue={rend.valor}
                onBlur={(e) => {
                  const v = Number(e.target.value);
                  if (v > 0) onConfirmarRendimento(v);
                }}
              />
            </label>
          ) : null}
        </div>
      ) : null}

      <SecaoTransparencia
        titulo="Configuraremos depois"
        itens={transparencia.configuraremosDepois}
      />

      {transparencia.valoresReferencia.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Valores da planilha — referência</p>
          <SecaoTransparencia titulo="" itens={transparencia.valoresReferencia} />
          <p className="text-[11px] text-muted-foreground">
            Esses valores serão recalculados pelo CustoCerto.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function SecaoTransparencia({
  titulo,
  itens,
}: {
  titulo: string;
  itens: ReturnType<typeof montarTransparenciaFicha>['oQueSeraImportado'];
}) {
  if (itens.length === 0) return null;
  return (
    <div className="space-y-1.5">
      {titulo ? <p className="text-xs font-medium text-foreground">{titulo}</p> : null}
      <ul className="space-y-1">
        {itens.map((item, idx) => (
          <li key={`${item.rotulo}-${idx}`} className="flex items-start gap-2 text-xs">
            <IconeStatusImportacao
              nivel={
                item.estado === 'ok'
                  ? 'ok'
                  : item.estado === 'atencao'
                    ? 'atencao'
                    : 'atencao'
              }
              size={12}
              className={cn(
                'mt-0.5',
                (item.estado === 'depois' || item.estado === 'referencia') && 'opacity-50',
              )}
            />
            <span className="min-w-0">
              <span className="text-foreground">{item.rotulo}</span>
              {item.detalhe ? (
                <span className="block text-muted-foreground leading-relaxed">{item.detalhe}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
