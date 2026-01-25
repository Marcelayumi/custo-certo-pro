import { createContext, useContext, ReactNode, useCallback, useMemo } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { Ingrediente, Produto, FichaTecnica, DadosApp } from '@/types';
import { gerarId, calcularCustoUnitario } from '@/lib/formatters';

interface AppContextType {
  dados: DadosApp;
  carregando: boolean;
  // Ingredientes
  adicionarIngrediente: (ingrediente: Omit<Ingrediente, 'id' | 'custoUnitario'>) => void;
  atualizarIngrediente: (id: string, ingrediente: Partial<Omit<Ingrediente, 'id' | 'custoUnitario'>>) => void;
  removerIngrediente: (id: string) => void;
  // Produtos
  adicionarProduto: (produto: Omit<Produto, 'id'>) => void;
  atualizarProduto: (id: string, produto: Partial<Omit<Produto, 'id'>>) => void;
  removerProduto: (id: string) => void;
  // Fichas Técnicas
  salvarFichaTecnica: (ficha: Omit<FichaTecnica, 'id'> & { id?: string }) => void;
  removerFichaTecnica: (id: string) => void;
  obterFichaPorProduto: (produtoId: string) => FichaTecnica | undefined;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { dados, salvarDados, carregando } = useLocalStorage();

  // Ingredientes
  const adicionarIngrediente = useCallback((ingrediente: Omit<Ingrediente, 'id' | 'custoUnitario'>) => {
    const novoIngrediente: Ingrediente = {
      ...ingrediente,
      id: gerarId(),
      custoUnitario: calcularCustoUnitario(ingrediente.custoCompra, ingrediente.quantidadeComprada),
    };
    salvarDados({
      ...dados,
      ingredientes: [...dados.ingredientes, novoIngrediente],
    });
  }, [dados, salvarDados]);

  const atualizarIngrediente = useCallback((id: string, atualizacao: Partial<Omit<Ingrediente, 'id' | 'custoUnitario'>>) => {
    salvarDados({
      ...dados,
      ingredientes: dados.ingredientes.map((ing) => {
        if (ing.id !== id) return ing;
        const atualizado = { ...ing, ...atualizacao };
        return {
          ...atualizado,
          custoUnitario: calcularCustoUnitario(atualizado.custoCompra, atualizado.quantidadeComprada),
        };
      }),
    });
  }, [dados, salvarDados]);

  const removerIngrediente = useCallback((id: string) => {
    salvarDados({
      ...dados,
      ingredientes: dados.ingredientes.filter((ing) => ing.id !== id),
    });
  }, [dados, salvarDados]);

  // Produtos
  const adicionarProduto = useCallback((produto: Omit<Produto, 'id'>) => {
    const novoProduto: Produto = {
      ...produto,
      id: gerarId(),
    };
    salvarDados({
      ...dados,
      produtos: [...dados.produtos, novoProduto],
    });
  }, [dados, salvarDados]);

  const atualizarProduto = useCallback((id: string, atualizacao: Partial<Omit<Produto, 'id'>>) => {
    salvarDados({
      ...dados,
      produtos: dados.produtos.map((prod) =>
        prod.id === id ? { ...prod, ...atualizacao } : prod
      ),
    });
  }, [dados, salvarDados]);

  const removerProduto = useCallback((id: string) => {
    salvarDados({
      ...dados,
      produtos: dados.produtos.filter((prod) => prod.id !== id),
      fichasTecnicas: dados.fichasTecnicas.filter((ficha) => ficha.produtoId !== id),
    });
  }, [dados, salvarDados]);

  // Fichas Técnicas
  const salvarFichaTecnica = useCallback((ficha: Omit<FichaTecnica, 'id'> & { id?: string }) => {
    const fichaExistente = dados.fichasTecnicas.find((f) => f.produtoId === ficha.produtoId);
    
    if (fichaExistente) {
      salvarDados({
        ...dados,
        fichasTecnicas: dados.fichasTecnicas.map((f) =>
          f.produtoId === ficha.produtoId ? { ...f, ...ficha } : f
        ),
      });
    } else {
      salvarDados({
        ...dados,
        fichasTecnicas: [...dados.fichasTecnicas, { ...ficha, id: ficha.id || gerarId() }],
      });
    }
  }, [dados, salvarDados]);

  const removerFichaTecnica = useCallback((id: string) => {
    salvarDados({
      ...dados,
      fichasTecnicas: dados.fichasTecnicas.filter((ficha) => ficha.id !== id),
    });
  }, [dados, salvarDados]);

  const obterFichaPorProduto = useCallback((produtoId: string) => {
    return dados.fichasTecnicas.find((ficha) => ficha.produtoId === produtoId);
  }, [dados.fichasTecnicas]);

  const value = useMemo(() => ({
    dados,
    carregando,
    adicionarIngrediente,
    atualizarIngrediente,
    removerIngrediente,
    adicionarProduto,
    atualizarProduto,
    removerProduto,
    salvarFichaTecnica,
    removerFichaTecnica,
    obterFichaPorProduto,
  }), [
    dados,
    carregando,
    adicionarIngrediente,
    atualizarIngrediente,
    removerIngrediente,
    adicionarProduto,
    atualizarProduto,
    removerProduto,
    salvarFichaTecnica,
    removerFichaTecnica,
    obterFichaPorProduto,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp deve ser usado dentro de um AppProvider');
  }
  return context;
}
