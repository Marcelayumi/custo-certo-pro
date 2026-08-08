import type { EtapaImportacao } from '@/lib/importacao/tiposImportacao';

/** Frases humanas abaixo do stepper — apenas UX. */
export const FRASE_ETAPA_ONBOARDING: Record<
  Exclude<EtapaImportacao, 'importando'>,
  string
> = {
  arquivo: 'Recebendo sua planilha.',
  analise: 'Entendendo seus dados.',
  mapeamento: 'Organizando as informações.',
  correcoes: 'Corrigindo inconsistências.',
  previsualizacao: 'Conferindo os últimos detalhes.',
  resumo: 'Finalizando a importação.',
};

export function fraseEtapaOnboarding(etapa: EtapaImportacao): string {
  if (etapa === 'importando') return FRASE_ETAPA_ONBOARDING.previsualizacao;
  return FRASE_ETAPA_ONBOARDING[etapa];
}

export const MENSAGEM_INICIAL_TITULO = 'Vamos preparar sua empresa.';

export const MENSAGEM_INICIAL_DESCRICAO =
  'Envie sua planilha. O CustoCerto irá organizar automaticamente seus ingredientes, produtos e fichas técnicas. Antes da importação você poderá revisar tudo.';

export const MENSAGENS_ASSISTENTE_ETAPA = {
  arquivo: [
    'Envie sua planilha.',
    'Eu organizo ingredientes, produtos e fichas para você revisar antes de concluir.',
  ],
  analise: [
    'Estou analisando sua planilha.',
    'Vou identificar produtos, ingredientes e fichas.',
  ],
  mapeamento: [
    'Identifiquei quase todas as colunas.',
    'Confira apenas as que ficaram em dúvida.',
  ],
  correcoes: [
    'Corrigi automaticamente tudo o que consegui.',
    'Agora preciso apenas da sua confirmação em alguns casos.',
  ],
  revisao: [
    'Estamos quase terminando.',
    'Confira apenas os itens destacados.',
  ],
  resumo: [
    'Importação concluída. Agora vamos preparar sua precificação.',
  ],
} as const;

export function juntarMensagensAssistente(linhas: readonly string[]): string {
  return linhas.join(' ');
}
