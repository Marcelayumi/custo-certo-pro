import { useState } from 'react';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { CategoriaProduto } from '@/types';

export type ItemClassificacaoCategoria = {
  id: string;
  nome: string;
  categoria: CategoriaProduto;
};

type CategoriaAtiva = 'doce' | 'salgado';

type HistoricoAcao = {
  ids: string[];
  categoriaAnterior: Record<string, CategoriaProduto>;
};

type ClassificacaoCategoriaLoteProps = {
  itens: ItemClassificacaoCategoria[];
  onChange: (itens: ItemClassificacaoCategoria[]) => void;
  onSalvar?: () => void;
  onContinuarDepois?: () => void;
  salvando?: boolean;
  titulo?: string;
};

/**
 * UX de classificação em lote (Doce / Salgado).
 * Não persiste sozinha — o pai decide quando salvar.
 */
export function ClassificacaoCategoriaLote({
  itens,
  onChange,
  onSalvar,
  onContinuarDepois,
  salvando,
  titulo = 'Classificar produtos',
}: ClassificacaoCategoriaLoteProps) {
  const [categoriaAtiva, setCategoriaAtiva] = useState<CategoriaAtiva>('doce');
  const [historico, setHistorico] = useState<HistoricoAcao[]>([]);

  const classificados = itens.filter((i) => i.categoria === 'doce' || i.categoria === 'salgado').length;
  const restantes = itens.length - classificados;

  if (itens.length === 0) return null;

  const aplicarCategoria = (ids: string[], categoria: CategoriaProduto) => {
    if (ids.length === 0) return;
    const categoriaAnterior: Record<string, CategoriaProduto> = {};
    const proximos = itens.map((item) => {
      if (!ids.includes(item.id)) return item;
      categoriaAnterior[item.id] = item.categoria;
      return { ...item, categoria };
    });
    setHistorico((h) => [...h, { ids, categoriaAnterior }]);
    onChange(proximos);
  };

  const marcarItem = (id: string) => {
    aplicarCategoria([id], categoriaAtiva);
  };

  const selecionarTodos = () => {
    aplicarCategoria(
      itens.filter((i) => i.categoria == null).map((i) => i.id),
      categoriaAtiva,
    );
  };

  const limparSelecao = () => {
    aplicarCategoria(
      itens.map((i) => i.id),
      null,
    );
  };

  const desfazer = () => {
    const ultimo = historico[historico.length - 1];
    if (!ultimo) return;
    const proximos = itens.map((item) =>
      ultimo.ids.includes(item.id)
        ? { ...item, categoria: ultimo.categoriaAnterior[item.id] ?? null }
        : item,
    );
    setHistorico((h) => h.slice(0, -1));
    onChange(proximos);
  };

  return (
    <div className="space-y-3 rounded-lg border border-attention-surface-foreground/25 bg-attention-surface/10 px-4 py-4">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">{titulo}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 text-positive-surface-foreground">
            <IconeStatusImportacao nivel="ok" size={12} />
            {classificados} de {itens.length} classificados
          </span>
          {restantes > 0 ? (
            <span className="inline-flex items-center gap-1 text-attention-surface-foreground">
              <IconeStatusImportacao nivel="atencao" size={12} />
              {restantes} restantes
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-positive-surface-foreground">
              <IconeStatusImportacao nivel="ok" size={12} />
              Tudo classificado
            </span>
          )}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={categoriaAtiva === 'doce' ? 'default' : 'outline'}
          onClick={() => setCategoriaAtiva('doce')}
        >
          Doce
        </Button>
        <Button
          type="button"
          size="sm"
          variant={categoriaAtiva === 'salgado' ? 'default' : 'outline'}
          onClick={() => setCategoriaAtiva('salgado')}
        >
          Salgado
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Categoria ativa:{' '}
        <span className="font-medium capitalize text-foreground">{categoriaAtiva}</span>. Clique nos
        produtos para marcar.
      </p>

      <ul className="grid gap-1.5 sm:grid-cols-2">
        {itens.map((item) => {
          const marcado = item.categoria === 'doce' || item.categoria === 'salgado';
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => marcarItem(item.id)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors',
                  marcado
                    ? 'border-positive-surface-foreground/30 bg-positive-surface/25 text-positive-surface-foreground'
                    : 'border-border bg-background text-foreground hover:bg-muted/40',
                )}
              >
                <IconeStatusImportacao nivel={marcado ? 'ok' : 'atencao'} size={13} />
                <span className="min-w-0 truncate font-medium">{item.nome}</span>
                {marcado ? (
                  <span className="ml-auto shrink-0 text-[11px] capitalize opacity-80">
                    {item.categoria}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={selecionarTodos}>
          Selecionar todos
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={limparSelecao}>
          Limpar seleção
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={historico.length === 0}
          onClick={desfazer}
        >
          Desfazer última ação
        </Button>
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onContinuarDepois ? (
          <Button type="button" size="sm" variant="ghost" onClick={onContinuarDepois}>
            Salvar e continuar depois
          </Button>
        ) : null}
        {onSalvar ? (
          <Button
            type="button"
            size="sm"
            disabled={salvando || classificados === 0}
            onClick={onSalvar}
          >
            {salvando ? 'Salvando…' : 'Confirmar classificação'}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
