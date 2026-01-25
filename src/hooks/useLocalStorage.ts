import { useState, useEffect, useCallback } from 'react';
import type { DadosApp } from '@/types';

const STORAGE_KEY = 'custo-certo-dados';

const dadosIniciais: DadosApp = {
  ingredientes: [],
  produtos: [],
  fichasTecnicas: [],
};

export function useLocalStorage() {
  const [dados, setDados] = useState<DadosApp>(dadosIniciais);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const dadosSalvos = localStorage.getItem(STORAGE_KEY);
    if (dadosSalvos) {
      try {
        setDados(JSON.parse(dadosSalvos));
      } catch (e) {
        console.error('Erro ao carregar dados:', e);
      }
    }
    setCarregando(false);
  }, []);

  const salvarDados = useCallback((novosDados: DadosApp) => {
    setDados(novosDados);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(novosDados));
  }, []);

  return { dados, salvarDados, carregando };
}
