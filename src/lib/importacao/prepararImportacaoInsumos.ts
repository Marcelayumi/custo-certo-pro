import { getApiErrorMessage } from '@/lib/api/apiError';
import { avaliarProntidaoInsumoImportacao } from '@/lib/importacao/insumos/avaliarProntidaoInsumoImportacao';
import type { FuncoesPersistenciaInsumo } from '@/lib/importacao/executarImportacaoInsumos';
import type { LinhaPreVisualizacao } from '@/lib/importacao/tiposImportacao';
import type { RegistroInsumoImportacao } from '@/lib/importacao/tipos/insumos';
import {
  linhaInsumoPodePreparar,
  paraInsumoInput,
} from '@/lib/importacao/validarInsumos';

export type ResumoPreparacaoInsumos = {
  criados: number;
  atualizados: number;
  reutilizados: number;
  erros: Array<{ indice: number; nome: string; mensagem: string }>;
};

function marcarErroPreparacao(
  linha: LinhaPreVisualizacao<RegistroInsumoImportacao>,
  mensagem: string,
): LinhaPreVisualizacao<RegistroInsumoImportacao> {
  return {
    ...linha,
    preparadoNaImportacao: false,
    avisos: [
      {
        codigo: 'valor-invalido',
        mensagem,
      },
    ],
  };
}

/**
 * Etapa intermediária do fluxo de ingredientes:
 * cria novos, atualiza/reutiliza existentes e marca linhas como prontas.
 * Usa a mesma avaliação de prontidão da Revisão.
 */
export async function prepararImportacaoInsumos(input: {
  linhas: LinhaPreVisualizacao<RegistroInsumoImportacao>[];
  persistencia: FuncoesPersistenciaInsumo;
  onProgresso?: (atual: number, total: number) => void;
}): Promise<{
  linhas: LinhaPreVisualizacao<RegistroInsumoImportacao>[];
  resumo: ResumoPreparacaoInsumos;
}> {
  const erros: ResumoPreparacaoInsumos['erros'] = [];
  let criados = 0;
  let atualizados = 0;
  let reutilizados = 0;

  const candidatas = input.linhas.filter(linhaInsumoPodePreparar);
  const total = Math.max(candidatas.length, 1);
  let atual = 0;
  const resultado = [...input.linhas];

  for (let i = 0; i < resultado.length; i += 1) {
    const linha = resultado[i];
    const avaliacao = avaliarProntidaoInsumoImportacao(linha);
    if (!avaliacao.pronto || !linha.registro) continue;

    atual += 1;
    input.onProgresso?.(atual, total);

    // Decisão criar / criar-novo NÃO exige insumoId pré-existente.
    const payload = paraInsumoInput(linha.registro);

    try {
      if (linha.status === 'duplicado' && linha.decisaoDuplicado === 'ignorar') {
        reutilizados += 1;
        resultado[i] = {
          ...linha,
          status: 'ok',
          avisos: [],
          preparadoNaImportacao: true,
          decisaoDuplicado: 'ignorar',
        };
        continue;
      }

      if (
        linha.status === 'duplicado' &&
        linha.decisaoDuplicado === 'atualizar' &&
        linha.duplicadoIdExistente
      ) {
        await input.persistencia.atualizar({
          id: linha.duplicadoIdExistente,
          version: linha.duplicadoVersion,
          ...payload,
        });
        atualizados += 1;
        resultado[i] = {
          ...linha,
          status: 'ok',
          avisos: [],
          preparadoNaImportacao: true,
          decisaoDuplicado: 'atualizar',
        };
        continue;
      }

      // Novo ou criar-novo — sem exigir insumoId
      await input.persistencia.criar(payload);
      criados += 1;
      resultado[i] = {
        ...linha,
        status: 'ok',
        avisos: [],
        preparadoNaImportacao: true,
        produtoAusenteNome: undefined,
        insumoAusenteNome: undefined,
      };
    } catch (err) {
      const mensagem = getApiErrorMessage(err);
      erros.push({
        indice: linha.indice,
        nome: linha.registro.nome,
        mensagem,
      });
      resultado[i] = marcarErroPreparacao(linha, mensagem);
    }
  }

  return {
    linhas: resultado,
    resumo: { criados, atualizados, reutilizados, erros },
  };
}
