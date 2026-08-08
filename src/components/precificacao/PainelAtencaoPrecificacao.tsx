import { useMemo, useCallback, useState, useEffect, type RefObject } from 'react';
import { Search } from 'lucide-react';
import { CardProdutoPrecificacao } from '@/components/precificacao/CardProdutoPrecificacao';
import { SecaoCanaisVendaGlobal } from '@/components/precificacao/SecaoCanaisVendaGlobal';
import { SecaoCategoriaPrecificacao } from '@/components/precificacao/SecaoCategoriaPrecificacao';
import { CabecalhoSecaoCatalogo } from '@/components/ui/CabecalhoSecaoCatalogo';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/input';
import type { ProductHealth } from '@/lib/productHealth';
import {
  SECOES_CATEGORIA_PRECIFICACAO,
  agruparProdutosPrecificacaoPorCategoria,
  CLASSE_TITULO_SECAO_PRECIFICACAO,
  type GrupoCategoriaPrecificacao,
  type NavegacaoAssistentePendencia,
  type ProdutoPainelPrecificacao,
  type ResumoPrecificacao,
  type SemanticoIndicadorPrecificacao,
} from '@/lib/precificacao/painelPrecificacao';

export type NavegacaoIndicadorLista = {

  sequencia: number;

  produtoIds: string[];

  categoriasAbertas: GrupoCategoriaPrecificacao[];

  semantico: SemanticoIndicadorPrecificacao;

  expandirProdutosDestacados?: boolean;

};



export type PainelAtencaoPrecificacaoProps = {

  secaoListaRef?: RefObject<HTMLDivElement>;

  busca: string;

  onBuscaChange: (valor: string) => void;

  resumo: ResumoPrecificacao;

  tituloListagem?: string | null;

  produtos: ProdutoPainelPrecificacao[];

  totalProdutosListaBase: number;

  onLimparBusca: () => void;

  navegacaoLista: NavegacaoIndicadorLista | null;

  produtosFlashSucesso: Set<string>;

  produtosDestaqueSaindo?: Set<string>;

  saudePorProduto: Map<string, ProductHealth>;

  produtoSelecionadoId: string;

  onSelecionarProduto: (id: string) => void;

  onCriarFicha: (id: string) => void;

  onAbrirPrecosCanal?: (id: string) => void;

  canaisConfiguradosPorProduto?: Map<string, boolean>;

  todosSemFicha: boolean;

  onIrProdutos: () => void;

  onIrFichas: () => void;

  navegacaoAssistente?: NavegacaoAssistentePendencia | null;

};



/** Busca rápida + lista de produtos — zona de execução da tela. */

export function ExecucaoPrecificacao({

  secaoListaRef,

  busca,

  onBuscaChange,

  resumo,

  tituloListagem,

  produtos,

  totalProdutosListaBase,

  onLimparBusca,

  navegacaoLista,

  produtosFlashSucesso,

  produtosDestaqueSaindo = new Set(),

  saudePorProduto,

  produtoSelecionadoId,

  onSelecionarProduto,

  onCriarFicha,

  onAbrirPrecosCanal,

  canaisConfiguradosPorProduto,

  todosSemFicha,

  onIrProdutos,

  onIrFichas,

  navegacaoAssistente = null,

}: Pick<

  PainelAtencaoPrecificacaoProps,

  | 'secaoListaRef'

  | 'busca'

  | 'onBuscaChange'

  | 'resumo'

  | 'tituloListagem'

  | 'produtos'

  | 'totalProdutosListaBase'

  | 'onLimparBusca'

  | 'navegacaoLista'

  | 'produtosFlashSucesso'

  | 'produtosDestaqueSaindo'

  | 'saudePorProduto'

  | 'produtoSelecionadoId'

  | 'onSelecionarProduto'

  | 'onCriarFicha'

  | 'onAbrirPrecosCanal'

  | 'canaisConfiguradosPorProduto'

  | 'todosSemFicha'

  | 'onIrProdutos'

  | 'onIrFichas'

  | 'navegacaoAssistente'

>) {

  const [produtosExpandidos, setProdutosExpandidos] = useState<Set<string>>(() => new Set());

  const buscaAtiva = busca.trim().length > 0;

  const produtosDestacados = useMemo(

    () => new Set(navegacaoLista?.produtoIds ?? []),

    [navegacaoLista],

  );

  const categoriasAbertas = useMemo(

    () => new Set(navegacaoLista?.categoriasAbertas ?? []),

    [navegacaoLista],

  );



  const produtosPorCategoria = useMemo(

    () => agruparProdutosPrecificacaoPorCategoria(produtos),

    [produtos],

  );



  const secoesVisiveis = useMemo(

    () => SECOES_CATEGORIA_PRECIFICACAO.filter((secao) => produtosPorCategoria[secao.chave].length > 0),

    [produtosPorCategoria],

  );

  const alternarExpansaoProduto = useCallback((produtoId: string) => {
    setProdutosExpandidos((atual) => {
      const next = new Set(atual);
      if (next.has(produtoId)) next.delete(produtoId);
      else next.add(produtoId);
      return next;
    });
  }, []);

  const expandirProdutos = useCallback((produtoIds: string[]) => {
    setProdutosExpandidos(new Set(produtoIds));
  }, []);

  useEffect(() => {
    if (!navegacaoLista?.expandirProdutosDestacados) return;
    if (!navegacaoLista.produtoIds.length) return;
    expandirProdutos(navegacaoLista.produtoIds);
  }, [
    navegacaoLista?.sequencia,
    navegacaoLista?.expandirProdutosDestacados,
    navegacaoLista?.produtoIds,
    expandirProdutos,
  ]);

  const sinalAberturaCategoria = navegacaoAssistente?.sequencia ?? navegacaoLista?.sequencia;



  return (

    <div className="space-y-6">

      <SecaoCanaisVendaGlobal />



      {tituloListagem && totalProdutosListaBase > 0 && secoesVisiveis.length > 0 && (

        <div className="pt-1 space-y-1">

          <p className="text-base font-semibold text-foreground">{tituloListagem}</p>

        </div>

      )}



      {totalProdutosListaBase > 0 || resumo.cadastrados > 0 ? (

        <section ref={secaoListaRef} className="scroll-mt-6 space-y-3">

          <section className="space-y-2 pt-2">

            <div className="space-y-1">

              <h2 className="text-base font-semibold">Busca rápida</h2>

              <p className="text-sm text-muted-foreground leading-relaxed">

                Encontre qualquer produto para consultar ou definir seu preço de venda.

              </p>

            </div>

            <div className="relative max-w-md">

              <Search

                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground"

                size={18}

              />

              <Input

                placeholder="Buscar produto por nome..."

                value={busca}

                onChange={(e) => onBuscaChange(e.target.value)}

                className="pl-10 bg-background"

              />

            </div>

          </section>

          <h2 className={CLASSE_TITULO_SECAO_PRECIFICACAO}>Lista de produtos</h2>



          {secoesVisiveis.length > 0 ? (

            <div className="space-y-3">

              {secoesVisiveis.map((secao) => (
                <SecaoCategoriaPrecificacao

                  key={secao.chave}

                  chave={secao.chave}

                  abertaPorNavegacao={categoriasAbertas.has(secao.chave)}

                  sinalAberturaNavegacao={sinalAberturaCategoria}

                  revelarItemIds={navegacaoLista?.produtoIds}

                  cabecalho={

                    <CabecalhoSecaoCatalogo
                      categoria={secao.chave}
                      titulo={secao.titulo}
                      contador={produtosPorCategoria[secao.chave].length}
                      rotuloContador={secao.rotuloContador}
                      className="border-b-0 flex-1"
                    />

                  }

                  itens={produtosPorCategoria[secao.chave]}

                  buscaAtiva={buscaAtiva}

                  renderItem={(produto) => (
                    <CardProdutoPrecificacao
                      produto={produto}
                      saude={saudePorProduto.get(produto.id)}
                      selecionado={produtoSelecionadoId === produto.id}
                      expandido={produtosExpandidos.has(produto.id)}
                      onAlternarExpansao={(id) => alternarExpansaoProduto(id)}
                      destaquePendencia={
                        produtosDestacados.has(produto.id) || produtosDestaqueSaindo.has(produto.id)
                      }
                      destaquePendenciaSaindo={produtosDestaqueSaindo.has(produto.id)}
                      flashSucesso={produtosFlashSucesso.has(produto.id)}
                      temCanalConfigurado={canaisConfiguradosPorProduto?.get(produto.id) ?? false}
                      onSelecionar={onSelecionarProduto}
                      onCriarFicha={onCriarFicha}
                      onAbrirPrecosCanal={onAbrirPrecosCanal}
                    />
                  )}

                  getItemKey={(produto) => produto.id}

                />

              ))}

            </div>

          ) : buscaAtiva ? (

            <EmptyState
              variant="inline"
              icon={Search}
              titulo="Nenhum produto encontrado"
              descricao="Tente outro termo ou limpe o campo de busca."
              acao={{
                label: 'Limpar busca',
                onClick: onLimparBusca,
              }}
              className="rounded-lg border bg-muted/20"
            />

          ) : (

            <EmptyState
              variant="inline"
              icon={Search}
              titulo="Nenhum produto encontrado"
              descricao="Não há produtos nesta lista no momento."
              className="rounded-lg border bg-muted/20"
            />

          )}

        </section>

      ) : (

        <div ref={secaoListaRef} className="scroll-mt-6">
          <EmptyState
            variant="inline"
            icon={Search}
            titulo={
              todosSemFicha
                ? 'Produtos sem ficha técnica'
                : 'Nenhum produto cadastrado'
            }
            descricao={
              todosSemFicha
                ? 'Crie as fichas técnicas para liberar a precificação.'
                : 'Cadastre produtos para começar a precificar.'
            }
            acao={{
              label: todosSemFicha ? 'Ir para Ficha Técnica' : 'Cadastrar produtos',
              onClick: todosSemFicha ? onIrFichas : onIrProdutos,
            }}
          />
        </div>

      )}

    </div>

  );

}

