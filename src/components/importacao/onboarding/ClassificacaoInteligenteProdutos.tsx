import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  rotuloClassificacaoInteligente,
  rotuloConfiancaClassificacao,
} from '@/lib/importacao/classificacaoInteligente/analisarClassificacaoProdutos';
import type {
  ClassificacaoInteligenteSugerida,
  SugestaoClassificacaoInteligente,
} from '@/lib/importacao/classificacaoInteligente/tipos';
import { cn } from '@/lib/utils';

const OPCOES: ClassificacaoInteligenteSugerida[] = [
  'doce',
  'salgado',
  'revenda',
  'base-producao',
];

type ClassificacaoInteligenteProdutosProps = {
  sugestoes: SugestaoClassificacaoInteligente[];
  onChange: (sugestoes: SugestaoClassificacaoInteligente[]) => void;
  onConfirmar: () => void;
  onRevisarIndividualmente?: () => void;
  onContinuarDepois?: () => void;
  salvando?: boolean;
};

function badgeConfianca(confianca: SugestaoClassificacaoInteligente['confianca']) {
  if (confianca === 'alta') {
    return 'border-positive-surface-foreground/30 bg-positive-surface/25 text-positive-surface-foreground';
  }
  if (confianca === 'media') {
    return 'border-attention-surface-foreground/30 bg-attention-surface/20 text-attention-surface-foreground';
  }
  return 'border-border bg-muted/40 text-muted-foreground';
}

/**
 * Etapa final da Central: revisa sugestões do motor.
 * Nunca persiste sozinha — o pai confirma.
 */
export function ClassificacaoInteligenteProdutos({
  sugestoes,
  onChange,
  onConfirmar,
  onRevisarIndividualmente,
  onContinuarDepois,
  salvando,
}: ClassificacaoInteligenteProdutosProps) {
  const [expandidos, setExpandidos] = useState<Record<string, boolean>>({});
  const [modoIndividual, setModoIndividual] = useState(false);

  const alteradas = useMemo(
    () => sugestoes.filter((s) => s.escolha !== s.sugestao).length,
    [sugestoes],
  );

  if (sugestoes.length === 0) return null;

  const alterarEscolha = (produtoId: string, escolha: ClassificacaoInteligenteSugerida) => {
    onChange(
      sugestoes.map((s) =>
        s.produtoId === produtoId ? { ...s, escolha, fonte: 'confirmacao-usuario' } : s,
      ),
    );
  };

  const toggleExpandido = (id: string) => {
    setExpandidos((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/[0.03] px-4 py-4">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">Classificação Inteligente</p>
        <p className="text-xs text-muted-foreground">
          O Assistente analisou seus produtos e preparou algumas sugestões de classificação.
          Revise antes de concluir a importação.
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <IconeStatusImportacao nivel="ok" size={12} />
            {sugestoes.length} produto{sugestoes.length === 1 ? '' : 's'} analisado
            {sugestoes.length === 1 ? '' : 's'}
          </span>
          {alteradas > 0 ? (
            <span className="inline-flex items-center gap-1 text-attention-surface-foreground">
              <IconeStatusImportacao nivel="atencao" size={12} />
              {alteradas} alterada{alteradas === 1 ? '' : 's'} por você
            </span>
          ) : null}
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Produto</th>
              <th className="px-3 py-2 font-medium">Sugestão</th>
              <th className="px-3 py-2 font-medium">Confiança</th>
              <th className="px-3 py-2 font-medium">Motivo</th>
              <th className="px-3 py-2 font-medium">Categoria escolhida</th>
            </tr>
          </thead>
          <tbody>
            {sugestoes.map((s) => {
              const temUso = s.usadoEmFichas.length > 0;
              const aberto = Boolean(expandidos[s.produtoId]);
              return (
                <tr key={s.produtoId} className="border-t border-border align-top">
                  <td className="px-3 py-2">
                    <div className="space-y-1">
                      <p className="font-medium text-foreground">{s.nome}</p>
                      {temUso ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                          onClick={() => toggleExpandido(s.produtoId)}
                        >
                          {aberto ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                          Utilizado em {s.usadoEmFichas.length} ficha
                          {s.usadoEmFichas.length === 1 ? '' : 's'}
                        </button>
                      ) : null}
                      {aberto && temUso ? (
                        <ul className="ml-4 list-disc text-[11px] text-muted-foreground">
                          {s.usadoEmFichas.map((nome) => (
                            <li key={nome}>{nome}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {rotuloClassificacaoInteligente(s.sugestao)}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={cn(
                        'inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium',
                        badgeConfianca(s.confianca),
                      )}
                    >
                      {rotuloConfiancaClassificacao(s.confianca)}
                    </span>
                  </td>
                  <td className="max-w-[220px] px-3 py-2 text-xs text-muted-foreground">
                    {s.motivo}
                  </td>
                  <td className="px-3 py-2">
                    <Select
                      value={s.escolha}
                      onValueChange={(v) =>
                        alterarEscolha(s.produtoId, v as ClassificacaoInteligenteSugerida)
                      }
                    >
                      <SelectTrigger className="h-8 w-[180px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {OPCOES.map((op) => (
                          <SelectItem key={op} value={op}>
                            {rotuloClassificacaoInteligente(op)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!modoIndividual ? (
        <p className="text-xs text-muted-foreground">
          Nenhuma classificação é aplicada automaticamente. Confirme as sugestões ou revise
          individualmente antes de salvar.
        </p>
      ) : (
        <p className="text-xs text-attention-surface-foreground">
          Modo revisão individual: altere a categoria de cada produto na coluna à direita.
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onContinuarDepois ? (
          <Button type="button" size="sm" variant="ghost" onClick={onContinuarDepois}>
            Continuar depois
          </Button>
        ) : null}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setModoIndividual(true);
            onRevisarIndividualmente?.();
          }}
        >
          Revisar individualmente
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={salvando || sugestoes.length === 0}
          onClick={onConfirmar}
        >
          {salvando ? 'Salvando…' : 'Confirmar sugestões'}
        </Button>
      </div>
    </div>
  );
}
