import { Search } from 'lucide-react';
import { CardIndicadorFiltro } from '@/components/precificacao/CardIndicadorFiltro';
import { CardProdutoPrecificacao } from '@/components/precificacao/CardProdutoPrecificacao';
import { ControleListaProdutosExpansivel } from '@/components/ui/ExpandableProductSection';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useListaProdutosExpansivel } from '@/hooks/useListaProdutosExpansivel';
import type { ProductHealth } from '@/lib/productHealth';
import {
  INDICADORES_RESUMO_PRECIFICACAO,
  type FiltroPrecificacao,
  type ProdutoPainelPrecificacao,
  type ResumoPrecificacao,
  valorIndicadorResumo,
} from '@/lib/precificacao/painelPrecificacao';

type PainelAtencaoPrecificacaoProps = {
  busca: string;
  onBuscaChange: (valor: string) => void;
  filtro: FiltroPrecificacao;
  onFiltroChange: (filtro: FiltroPrecificacao) => void;
  resumo: ResumoPrecificacao;
  mensagem: string;
  produtos: ProdutoPainelPrecificacao[];
  saudePorProduto: Map<string, ProductHealth>;
  produtoSelecionadoId: string;
  onSelecionarProduto: (id: string) => void;
  onCriarFicha: (id: string) => void;
  todosSemFicha: boolean;
  onIrProdutos: () => void;
  onIrFichas: () => void;
};

export function PainelAtencaoPrecificacao({
  busca,
  onBuscaChange,
  filtro,
  onFiltroChange,
  resumo,
  mensagem,
  produtos,
  saudePorProduto,
  produtoSelecionadoId,
  onSelecionarProduto,
  onCriarFicha,
  todosSemFicha,
  onIrProdutos,
  onIrFichas,
}: PainelAtencaoPrecificacaoProps) {
  const buscaAtiva = busca.trim().length > 0;
  const { listaProgressiva, expandir, recolher } = useListaProdutosExpansivel(
    produtos,
    buscaAtiva,
  );

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">O que precisa de atenção agora?</h2>

      <div className="relative max-w-md">
        <Search
          className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground"
          size={18}
        />
        <Input
          placeholder="Buscar produto para precificar..."
          value={busca}
          onChange={(e) => onBuscaChange(e.target.value)}
          className="pl-10 bg-background"
        />
      </div>

      <p className="text-sm text-muted-foreground leading-relaxed">{mensagem}</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {INDICADORES_RESUMO_PRECIFICACAO.map((indicador) => (
          <CardIndicadorFiltro
            key={indicador.filtro}
            filtro={indicador.filtro}
            rotulo={indicador.rotulo}
            valor={valorIndicadorResumo(indicador.filtro, resumo)}
            semantico={indicador.semantico}
            ativo={filtro === indicador.filtro}
            onSelecionar={onFiltroChange}
          />
        ))}
      </div>

      {produtos.length > 0 ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {listaProgressiva.itens.map((produto) => (
              <CardProdutoPrecificacao
                key={produto.id}
                produto={produto}
                saude={saudePorProduto.get(produto.id)}
                selecionado={produtoSelecionadoId === produto.id}
                onSelecionar={onSelecionarProduto}
                onCriarFicha={onCriarFicha}
              />
            ))}
          </div>
          <ControleListaProdutosExpansivel
            lista={listaProgressiva}
            onExpandir={expandir}
            onRecolher={recolher}
          />
        </div>
      ) : (
        <div className="text-center py-8 text-muted-foreground space-y-3">
          <Search size={32} className="mx-auto mb-2 opacity-50" />
          <p>
            {todosSemFicha
              ? 'Crie as fichas técnicas para liberar a precificação.'
              : 'Nenhum produto encontrado neste filtro.'}
          </p>
          {todosSemFicha ? (
            <Button variant="outline" size="sm" onClick={onIrFichas}>
              Ir para Ficha Técnica
            </Button>
          ) : resumo.cadastrados === 0 ? (
            <Button variant="outline" size="sm" onClick={onIrProdutos}>
              Cadastrar produtos
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}
