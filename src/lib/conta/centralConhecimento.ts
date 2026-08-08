export type ArtigoConhecimento = {
  id: string;
  pergunta: string;
  /** Placeholder curto — expandir conforme dúvidas reais dos usuários. */
  resposta: string;
};

export type CategoriaConhecimento = {
  id: string;
  titulo: string;
  artigos: ArtigoConhecimento[];
};

/**
 * Central de Conhecimento — estrutura expansível.
 * Novas dúvidas recorrentes devem virar artigos aqui.
 */
export const CATEGORIAS_CONHECIMENTO: CategoriaConhecimento[] = [
  {
    id: 'precificacao',
    titulo: 'Precificação',
    artigos: [
      {
        id: 'preco-recomendado',
        pergunta: 'Como o sistema calcula o preço recomendado?',
        resposta:
          'O preço recomendado considera o custo unitário do produto, despesas variáveis, impostos e a margem desejada. Em breve detalharemos a fórmula completa nesta seção.',
      },
      {
        id: 'o-que-e-margem',
        pergunta: 'O que é margem?',
        resposta:
          'Margem é o percentual do preço de venda que sobra após descontar os custos. Ela indica quanto você ganha em cada venda.',
      },
      {
        id: 'o-que-e-markup',
        pergunta: 'O que é markup?',
        resposta:
          'Markup é o índice aplicado sobre o custo para formar o preço de venda. Diferente da margem, ele parte do custo e “sobe” até o preço.',
      },
      {
        id: 'sugerir-preco',
        pergunta: 'Como interpretar a sugestão de preço?',
        resposta:
          'A sugestão é uma referência para atingir sua meta de lucro. Você pode ajustá-la conforme o mercado e o posicionamento do produto.',
      },
    ],
  },
  {
    id: 'produtos',
    titulo: 'Produtos',
    artigos: [
      {
        id: 'sem-preco',
        pergunta: 'Por que meu produto aparece sem preço?',
        resposta:
          'Produtos sem preço de venda definido aparecem como pendentes. Informe o preço na precificação para liberá-los nas análises.',
      },
      {
        id: 'ficha-tecnica',
        pergunta: 'Por que um produto precisa de ficha técnica?',
        resposta:
          'A ficha técnica lista os ingredientes e quantidades usadas. Sem ela, o custo de produção não pode ser calculado corretamente.',
      },
      {
        id: 'como-precificar',
        pergunta: 'Como funciona a precificação?',
        resposta:
          'Com o custo conhecido, o CustoCerto sugere preços por canal e margem. Você define o valor final e acompanha a saúde financeira do produto.',
      },
    ],
  },
  {
    id: 'ingredientes-custos',
    titulo: 'Ingredientes e Custos',
    artigos: [
      {
        id: 'cadastrar-ingredientes',
        pergunta: 'Como cadastrar ingredientes corretamente?',
        resposta:
          'Cadastre com a unidade de compra e o preço atual. Mantenha as quantidades alinhadas às fichas técnicas para o custo ficar preciso.',
      },
      {
        id: 'fixo-variavel',
        pergunta: 'Qual a diferença entre custo fixo e custo variável?',
        resposta:
          'Custos fixos ocorrem independentemente do volume de vendas (aluguel, salários). Variáveis mudam com a produção ou venda (embalagens, comissões).',
      },
      {
        id: 'atualizar-custos',
        pergunta: 'Como atualizar custos?',
        resposta:
          'Atualize o preço do ingrediente ou a despesa correspondente. O impacto nos produtos relacionados aparece no Assistente e nas análises.',
      },
    ],
  },
  {
    id: 'metas',
    titulo: 'Metas e Crescimento',
    artigos: [
      {
        id: 'projecao-mensal',
        pergunta: 'Como a projeção mensal é calculada?',
        resposta:
          'A projeção usa o ritmo de faturamento do mês e os dias restantes para estimar se você atingirá a meta. Em breve detalharemos o cálculo completo.',
      },
      {
        id: 'meta-diaria',
        pergunta: 'Como funciona a meta diária?',
        resposta:
          'A meta diária divide o que ainda falta faturar pelos dias de funcionamento restantes no mês, orientando o esforço do dia.',
      },
    ],
  },
  {
    id: 'relatorios',
    titulo: 'Relatórios',
    artigos: [
      {
        id: 'interpretar-margem',
        pergunta: 'Como interpretar a margem?',
        resposta:
          'Margens altas indicam boa lucratividade. Margens baixas ou negativas pedem revisão de preço, custo ou mix de vendas.',
      },
      {
        id: 'interpretar-lucro',
        pergunta: 'Como interpretar o lucro?',
        resposta:
          'O lucro mostra o resultado após custos e despesas. Compare com a meta e o histórico para entender a saúde do mês.',
      },
      {
        id: 'usar-relatorios',
        pergunta: 'Como utilizar os relatórios para tomar decisões?',
        resposta:
          'Use o Relatório Mensal e a Análise do Negócio para priorizar produtos, canais e categorias que mais contribuem — ou mais prejudicam — o resultado.',
      },
    ],
  },
  {
    id: 'conta',
    titulo: 'Conta',
    artigos: [
      {
        id: 'alterar-senha',
        pergunta: 'Como alterar minha senha?',
        resposta:
          'No Hub da Conta, abra Conta e Segurança → Alterar senha. Informe a senha atual e a nova, seguindo as regras de segurança.',
      },
      {
        id: 'alterar-email',
        pergunta: 'Como alterar meu e-mail?',
        resposta:
          'Em Conta e Segurança → Alterar e-mail, informe o novo endereço e confirme com sua senha. A mudança só vale após clicar no link enviado por e-mail.',
      },
      {
        id: 'assinatura',
        pergunta: 'Como funciona minha assinatura?',
        resposta:
          'O plano atual aparece no Hub da Conta e na seção Assinatura. Upgrade e cobrança estarão disponíveis conforme a evolução comercial do produto.',
      },
    ],
  },
  {
    id: 'assistente',
    titulo: 'Assistente Inteligente',
    artigos: [
      {
        id: 'como-funciona',
        pergunta: 'Como funciona o Assistente Inteligente?',
        resposta:
          'Ele analisa seus dados e destaca o que precisa de atenção — cadastro incompleto, margens ruins, metas e oportunidades de melhoria.',
      },
      {
        id: 'pendencias',
        pergunta: 'Por que ele mostra produtos com pendências?',
        resposta:
          'Produtos sem ficha, sem preço ou com margem negativa impedem decisões confiáveis. O Assistente lista essas pendências para você priorizar o que resolver.',
      },
    ],
  },
];

export function filtrarCategoriasConhecimento(
  categorias: CategoriaConhecimento[],
  busca: string,
): CategoriaConhecimento[] {
  const termo = busca.trim().toLowerCase();
  if (!termo) return categorias;

  return categorias
    .map((cat) => ({
      ...cat,
      // Exibe só perguntas compatíveis; oculta categorias sem resultados.
      artigos: cat.artigos.filter(
        (a) =>
          a.pergunta.toLowerCase().includes(termo) ||
          a.resposta.toLowerCase().includes(termo) ||
          cat.titulo.toLowerCase().includes(termo),
      ),
    }))
    .filter((cat) => cat.artigos.length > 0);
}

/** Sugestões exibidas quando a busca não retorna resultados. */
export const SUGESTOES_BUSCA_CONHECIMENTO = [
  'margem',
  'ficha técnica',
  'custos',
  'precificação',
  'produtos',
] as const;

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Destaca a expressão pesquisada por completo (case-insensitive).
 * - Não destaca fragmentos no meio de palavras.
 * - Expressões com várias palavras são destacadas como um único bloco.
 */
export function segmentarDestaqueBusca(
  texto: string,
  busca: string,
): Array<{ texto: string; destaque: boolean }> {
  const termo = busca.trim().replace(/\s+/g, ' ');
  if (!termo) return [{ texto, destaque: false }];

  // Limites que não sejam letras/números (inclui acentos pt-BR).
  // A expressão inteira (ex.: "preço recomendado") é capturada de uma vez.
  const pattern = new RegExp(
    `(?<![0-9A-Za-zÀ-ÖØ-öø-ÿ])(${escaparRegex(termo)})(?![0-9A-Za-zÀ-ÖØ-öø-ÿ])`,
    'gi',
  );

  const segmentos: Array<{ texto: string; destaque: boolean }> = [];
  let ultimoIndice = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(texto)) !== null) {
    if (match.index > ultimoIndice) {
      segmentos.push({ texto: texto.slice(ultimoIndice, match.index), destaque: false });
    }
    segmentos.push({ texto: match[1], destaque: true });
    ultimoIndice = match.index + match[1].length;
  }

  if (ultimoIndice < texto.length) {
    segmentos.push({ texto: texto.slice(ultimoIndice), destaque: false });
  }

  if (segmentos.length === 0) return [{ texto, destaque: false }];
  return segmentos;
}
