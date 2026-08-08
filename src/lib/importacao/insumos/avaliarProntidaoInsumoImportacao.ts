/**
 * Fonte de verdade única: prontidão de um item na importação de insumos.
 * A Revisão (contador/status) e o preparador devem usar esta avaliação.
 */

import type { LinhaPreVisualizacao } from '@/lib/importacao/tiposImportacao';
import type { RegistroInsumoImportacao } from '@/lib/importacao/tipos/insumos';
import { montarPayloadQuantidadeCompra } from '@/lib/insumos/compraInsumo';

export type AcaoProntidaoInsumo =
  | 'criar'
  | 'reutilizar'
  | 'criar-novo'
  | 'ignorar'
  | 'corrigir';

export type AvaliacaoProntidaoInsumo = {
  /** Pode avançar em "Preparar importação" agora. */
  pronto: boolean;
  acao: AcaoProntidaoInsumo;
  pendencias: string[];
  erros: string[];
  motivo: string;
  /** Já persistido na etapa Preparar — não entra de novo no preparador. */
  jaPreparada: boolean;
};

function pendenciasCompra(registro: RegistroInsumoImportacao): string[] {
  const pendencias: string[] = [];
  if (registro.categoriaAmbigua) {
    pendencias.push('Confirme se é ingrediente ou embalagem');
  }
  if (registro.interpretacao && registro.interpretacao.estado !== 'ok') {
    pendencias.push(
      registro.interpretacao.mensagem || 'Confirme os dados de compra',
    );
  }
  if (!(registro.preco > 0)) {
    pendencias.push('Falta preço de compra');
  }
  if (!(registro.quantidade > 0)) {
    pendencias.push('Confirme a quantidade de compra');
  }
  if (!registro.unidade) {
    pendencias.push('Falta unidade de compra');
  }
  if (!registro.nome?.trim()) {
    pendencias.push('Falta o nome do item');
  }
  return pendencias;
}

function payloadPreparacaoValido(registro: RegistroInsumoImportacao): string[] {
  const erros: string[] = [];
  try {
    const qtd = montarPayloadQuantidadeCompra({
      quantidadeEmbalagem: registro.quantidade,
      unidadeCompra: registro.unidade,
      categoria: registro.categoria,
    });
    if (!(qtd.quantidade_embalagem > 0)) {
      erros.push('Quantidade convertida para cadastro é inválida');
    }
    if (!qtd.unidade_base) {
      erros.push('Unidade base do cadastro é inválida');
    }
  } catch {
    erros.push('Não foi possível montar o payload de compra');
  }
  return erros;
}

/**
 * Avalia se a linha está pronta para "Preparar importação".
 * Decisão `criar` / status `ok` NÃO exige `insumoId` / `duplicadoIdExistente`.
 */
export function avaliarProntidaoInsumoImportacao(
  linha: LinhaPreVisualizacao<RegistroInsumoImportacao>,
): AvaliacaoProntidaoInsumo {
  if (!linha.registro) {
    return {
      pronto: false,
      acao: 'corrigir',
      pendencias: ['Registro incompleto'],
      erros: [],
      motivo: 'Sem registro para preparar',
      jaPreparada: false,
    };
  }

  if (linha.preparadoNaImportacao) {
    return {
      pronto: false,
      acao: linha.decisaoDuplicado === 'ignorar' ? 'ignorar' : 'criar',
      pendencias: [],
      erros: [],
      motivo: 'Já preparado nesta importação',
      jaPreparada: true,
    };
  }

  const pendencias = pendenciasCompra(linha.registro);
  if (pendencias.length > 0) {
    return {
      pronto: false,
      acao: 'corrigir',
      pendencias,
      erros: [],
      motivo: pendencias[0]!,
      jaPreparada: false,
    };
  }

  const errosPayload = payloadPreparacaoValido(linha.registro);
  if (errosPayload.length > 0) {
    return {
      pronto: false,
      acao: 'corrigir',
      pendencias: errosPayload,
      erros: errosPayload,
      motivo: errosPayload[0]!,
      jaPreparada: false,
    };
  }

  if (linha.status === 'ok') {
    return {
      pronto: true,
      acao: 'criar',
      pendencias: [],
      erros: [],
      motivo: 'Pronto para criar',
      jaPreparada: false,
    };
  }

  if (linha.status === 'duplicado') {
    if (linha.decisaoDuplicado === 'ignorar') {
      return {
        pronto: true,
        acao: 'ignorar',
        pendencias: [],
        erros: [],
        motivo: 'Pronto para ignorar (reutilizar cadastro existente sem alterar)',
        jaPreparada: false,
      };
    }
    if (linha.decisaoDuplicado === 'atualizar') {
      if (!linha.duplicadoIdExistente) {
        return {
          pronto: false,
          acao: 'corrigir',
          pendencias: ['Escolha o cadastro existente para reutilizar'],
          erros: [],
          motivo: 'Falta o vínculo com o ingrediente existente',
          jaPreparada: false,
        };
      }
      return {
        pronto: true,
        acao: 'reutilizar',
        pendencias: [],
        erros: [],
        motivo: 'Pronto para reutilizar/atualizar',
        jaPreparada: false,
      };
    }
    if (linha.decisaoDuplicado === 'criar-novo') {
      return {
        pronto: true,
        acao: 'criar-novo',
        pendencias: [],
        erros: [],
        motivo: 'Pronto para criar como novo',
        jaPreparada: false,
      };
    }
    return {
      pronto: false,
      acao: 'corrigir',
      pendencias: ['Escolha criar, reutilizar ou ignorar'],
      erros: [],
      motivo: 'Escolha criar ou reutilizar',
      jaPreparada: false,
    };
  }

  const aviso = linha.avisos[0]?.mensagem;
  return {
    pronto: false,
    acao: 'corrigir',
    pendencias: pendencias.length ? pendencias : [aviso || 'Revise os dados deste item'],
    erros: [],
    motivo: aviso || 'Item ainda não está pronto para preparar',
    jaPreparada: false,
  };
}

/** Texto de status coerente com a avaliação (nunca "não encontrado" se for criar). */
export function rotuloStatusProntidaoInsumo(
  linha: LinhaPreVisualizacao<RegistroInsumoImportacao>,
): string {
  const av = avaliarProntidaoInsumoImportacao(linha);
  if (av.jaPreparada) return '✓ Preparado';
  // Mantém prontidão local para retry, mas evidencia o erro da última preparação.
  const erroPrep = linha.avisos.find(
    (a) => a.codigo === 'valor-invalido' && a.mensagem.trim().length > 0,
  );
  if (erroPrep && av.pronto) {
    return erroPrep.mensagem;
  }
  if (!av.pronto) {
    return av.motivo;
  }
  switch (av.acao) {
    case 'criar':
    case 'criar-novo':
      return 'Pronto para criar';
    case 'reutilizar':
      return '✓ Pronto para reutilizar';
    case 'ignorar':
      return 'Será ignorado';
    default:
      return av.motivo;
  }
}
