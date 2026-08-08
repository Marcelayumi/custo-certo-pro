import { getApiErrorMessage } from '@/lib/api/apiError';
import type { InsumoInput } from '@/hooks/useInsumos';
import type {
  DecisaoDuplicado,
  LinhaPreVisualizacao,
  ResultadoImportacaoLinha,
  ResumoImportacao,
} from '@/lib/importacao/tiposImportacao';
import type { RegistroInsumoImportacao } from '@/lib/importacao/tipos/insumos';
import { linhaPodeImportar, paraInsumoInput } from '@/lib/importacao/validarInsumos';

export type FuncoesPersistenciaInsumo = {
  criar: (input: InsumoInput) => Promise<unknown>;
  atualizar: (
    input: InsumoInput & { id: string; version?: number | null },
  ) => Promise<unknown>;
};

/**
 * Executa a importação linha a linha.
 * Linhas inválidas não interrompem o lote.
 */
export async function executarImportacaoInsumos(input: {
  linhas: LinhaPreVisualizacao<RegistroInsumoImportacao>[];
  persistencia: FuncoesPersistenciaInsumo;
  onProgresso?: (atual: number, total: number) => void;
}): Promise<{ resumo: ResumoImportacao; detalhes: ResultadoImportacaoLinha[] }> {
  const detalhes: ResultadoImportacaoLinha[] = [];
  const candidatas = input.linhas.filter(linhaPodeImportar);
  const total = candidatas.length;
  let atual = 0;

  for (const linha of input.linhas) {
    if (!linha.registro) {
      if (linha.status !== 'vazia') {
        detalhes.push({
          indice: linha.indice,
          nome: String(linha.valoresOriginais.Nome ?? linha.valoresOriginais.nome ?? ''),
          resultado: 'erro',
          mensagemErro: linha.avisos[0]?.mensagem ?? 'Registro inválido.',
        });
      }
      continue;
    }

    // Já persistido em "Preparar importação"
    if (linha.preparadoNaImportacao && linha.status === 'ok') {
      detalhes.push({
        indice: linha.indice,
        nome: linha.registro.nome,
        resultado:
          linha.decisaoDuplicado === 'atualizar'
            ? 'atualizado'
            : linha.decisaoDuplicado === 'ignorar'
              ? 'ignorado'
              : 'importado',
      });
      continue;
    }

    if (!linhaPodeImportar(linha)) {
      if (linha.status === 'duplicado' && linha.decisaoDuplicado === 'ignorar') {
        detalhes.push({
          indice: linha.indice,
          nome: linha.registro.nome,
          resultado: 'ignorado',
        });
      } else if (linha.status !== 'ok') {
        detalhes.push({
          indice: linha.indice,
          nome: linha.registro.nome,
          resultado: 'erro',
          mensagemErro: linha.avisos[0]?.mensagem ?? 'Registro inválido.',
        });
      }
      continue;
    }

    const payload = paraInsumoInput(linha.registro);
    const decisao: DecisaoDuplicado | undefined = linha.decisaoDuplicado;

    try {
      if (linha.status === 'duplicado' && decisao === 'atualizar' && linha.duplicadoIdExistente) {
        await input.persistencia.atualizar({
          id: linha.duplicadoIdExistente,
          version: linha.duplicadoVersion,
          ...payload,
        });
        detalhes.push({
          indice: linha.indice,
          nome: linha.registro.nome,
          resultado: 'atualizado',
        });
      } else {
        await input.persistencia.criar(payload);
        detalhes.push({
          indice: linha.indice,
          nome: linha.registro.nome,
          resultado: 'importado',
        });
      }
    } catch (err) {
      detalhes.push({
        indice: linha.indice,
        nome: linha.registro.nome,
        resultado: 'erro',
        mensagemErro: getApiErrorMessage(err),
      });
    }

    atual += 1;
    input.onProgresso?.(atual, Math.max(total, 1));
  }

  const resumo: ResumoImportacao = {
    importados: detalhes.filter((d) => d.resultado === 'importado').length,
    atualizados: detalhes.filter((d) => d.resultado === 'atualizado').length,
    ignorados: detalhes.filter((d) => d.resultado === 'ignorado').length,
    erros: detalhes.filter((d) => d.resultado === 'erro').length,
    detalhesErros: detalhes
      .filter((d) => d.resultado === 'erro')
      .map((d) => ({
        indice: d.indice,
        nome: d.nome,
        mensagem: d.mensagemErro ?? 'Erro desconhecido',
      })),
  };

  return { resumo, detalhes };
}
