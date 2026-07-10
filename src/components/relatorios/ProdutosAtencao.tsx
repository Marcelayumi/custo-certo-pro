import { useMemo } from 'react';
import type { MutableRefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ControleListaProdutosExpansivel } from '@/components/ui/ExpandableProductSection';
import { useListaProdutosExpansivel } from '@/hooks/useListaProdutosExpansivel';
import { formatarNomeExibicao } from '@/lib/formatters';
import {
  rotuloCategoriaProduto,
  rotuloStatusPendencia,
  type FiltroAtencaoNegocio,
  type ProdutoAnaliseCatalogo,
} from '@/lib/relatorios/analiseCatalogo';
import { cn } from '@/lib/utils';

const badgeBloco = {
  'sem-ficha': 'bg-attention-surface border-attention-surface-foreground/20',
  'sem-preco': 'bg-attention-surface border-attention-surface-foreground/20',
  'sem-categoria': 'bg-neutral-surface border-neutral-surface-foreground/20',
  'custo-desatualizado': 'bg-attention-surface border-attention-surface-foreground/20',
} as const;

const CTA_POR_BLOCO: Record<FiltroAtencaoNegocio, { rotulo: string; rota: string }> = {
  'sem-ficha': { rotulo: 'Resolver na Ficha Técnica', rota: '/fichas-tecnicas' },
  'sem-preco': { rotulo: 'Precificar Produtos', rota: '/precificacao' },
  'sem-categoria': { rotulo: 'Organizar Categorias', rota: '/produtos' },
  'custo-desatualizado': { rotulo: 'Atualizar Custos', rota: '/fichas-tecnicas' },
};

const BLOCOS: Array<{
  chave: FiltroAtencaoNegocio;
  titulo: string;
  listaChave: 'semFicha' | 'semPreco' | 'semCategoria' | 'custoDesatualizado';
}> = [
  { chave: 'sem-ficha', titulo: 'Sem ficha técnica', listaChave: 'semFicha' },
  { chave: 'sem-preco', titulo: 'Sem preço', listaChave: 'semPreco' },
  { chave: 'sem-categoria', titulo: 'Sem categoria', listaChave: 'semCategoria' },
  { chave: 'custo-desatualizado', titulo: 'Custo desatualizado', listaChave: 'custoDesatualizado' },
];

type ProdutosAtencaoProps = {
  atencao: {
    semFicha: ProdutoAnaliseCatalogo[];
    semPreco: ProdutoAnaliseCatalogo[];
    semCategoria: ProdutoAnaliseCatalogo[];
    custoDesatualizado: ProdutoAnaliseCatalogo[];
  };
  filtroDestacado: FiltroAtencaoNegocio | null;
  blocoRefs: MutableRefObject<Partial<Record<FiltroAtencaoNegocio, HTMLDivElement | null>>>;
};

function BlocoAtencao({
  chave,
  titulo,
  produtos,
  destacado,
  blocoRef,
}: {
  chave: FiltroAtencaoNegocio;
  titulo: string;
  produtos: ProdutoAnaliseCatalogo[];
  destacado: boolean;
  blocoRef: (el: HTMLDivElement | null) => void;
}) {
  const navigate = useNavigate();
  const buscaAtiva = false;
  const { listaProgressiva, expandir, recolher } = useListaProdutosExpansivel(produtos, buscaAtiva);
  const cta = CTA_POR_BLOCO[chave];

  if (produtos.length === 0) return null;

  return (
    <div
      ref={blocoRef}
      className={cn(
        'rounded-xl border p-4 space-y-3 scroll-mt-24 transition-shadow',
        badgeBloco[chave],
        destacado && 'ring-2 ring-primary shadow-md',
      )}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-base font-semibold">{titulo}</h3>
        <span className="text-xs text-muted-foreground">
          {produtos.length} {produtos.length === 1 ? 'produto' : 'produtos'}
        </span>
      </div>

      <ul className="space-y-2">
        {listaProgressiva.itens.map((produto) => {
          const categoria = rotuloCategoriaProduto(produto);
          return (
            <li
              key={produto.id}
              className="rounded-lg border bg-background/70 px-3 py-2.5"
            >
              <p className="text-sm font-medium">{formatarNomeExibicao(produto.nome)}</p>
              {categoria && <p className="text-xs text-muted-foreground">{categoria}</p>}
              <p className="text-xs text-muted-foreground mt-0.5">{rotuloStatusPendencia(chave)}</p>
            </li>
          );
        })}
      </ul>

      <ControleListaProdutosExpansivel
        lista={listaProgressiva}
        onExpandir={expandir}
        onRecolher={recolher}
      />

      {listaProgressiva.precisaControle && !listaProgressiva.tudoVisivel && (
        <p className="text-xs text-center text-muted-foreground">
          Ver lista completa ({produtos.length})
        </p>
      )}

      <Button type="button" className="w-full sm:w-auto" onClick={() => navigate(cta.rota)}>
        {cta.rotulo}
      </Button>
    </div>
  );
}

export function ProdutosAtencao({ atencao, filtroDestacado, blocoRefs }: ProdutosAtencaoProps) {
  const total = useMemo(
    () =>
      atencao.semFicha.length +
      atencao.semPreco.length +
      atencao.semCategoria.length +
      atencao.custoDesatualizado.length,
    [atencao],
  );

  if (total === 0) return null;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Produtos que precisam de atenção</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Pendências que impactam precificação e análises.
        </p>
      </div>
      <div className="space-y-4">
        {BLOCOS.map(({ chave, titulo, listaChave }) => (
          <BlocoAtencao
            key={chave}
            chave={chave}
            titulo={titulo}
            produtos={atencao[listaChave]}
            destacado={filtroDestacado === chave}
            blocoRef={(el) => {
              blocoRefs.current[chave] = el;
            }}
          />
        ))}
      </div>
    </section>
  );
}
