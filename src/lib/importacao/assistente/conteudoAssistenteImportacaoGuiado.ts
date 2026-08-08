export type PassoAssistenteImportacaoGuiado = {
  id: string;
  titulo: string;
  descricao: string;
  destaque?: string;
  exemplos?: Array<{ titulo: string; linhas: string[] }>;
  itens?: string[];
  opcional?: boolean;
};

export const INTRO_ASSISTENTE_IMPORTACAO = {
  titulo: 'Como funciona a importação do CustoCerto',
  texto:
    'Em poucos passos vamos organizar todas as informações da sua empresa. Seguindo esta ordem, o CustoCerto consegue calcular seus custos e preços com muito mais precisão.',
  tempoLeitura: '2 minutos',
  antesDeComecar: {
    titulo: 'Antes de começar',
    textos: [
      'Recomendamos manter sua planilha aberta durante a importação. Caso algum ingrediente ainda não esteja cadastrado, você poderá consultar os dados de compra e cadastrá-lo sem sair do processo.',
      'Para calcular corretamente seus custos, podemos precisar do preço pago e da quantidade da embalagem comprada.',
    ],
  },
  ordemResumo:
    'Começar pelos ingredientes facilita o reconhecimento das fichas técnicas e permite calcular os custos corretamente.',
} as const;

export const PASSOS_ASSISTENTE_IMPORTACAO: PassoAssistenteImportacaoGuiado[] = [
  {
    id: 'ingredientes',
    titulo: 'Ingredientes',
    descricao:
      'Nesta etapa você informa como compra cada ingrediente. São essas informações que permitem ao CustoCerto descobrir quanto custa cada grama, ml ou unidade utilizada nas receitas.',
    destaque:
      'Sem essas informações não é possível calcular corretamente o custo das receitas.',
    exemplos: [
      {
        titulo: 'Farinha',
        linhas: ['Preço pago: R$ 25,00', 'Quantidade comprada: 5 kg'],
      },
      {
        titulo: 'Açúcar',
        linhas: ['Preço pago: R$ 8,90', 'Quantidade comprada: 5 kg'],
      },
    ],
  },
  {
    id: 'embalagens',
    titulo: 'Embalagens',
    descricao:
      'Agora informe como suas embalagens são compradas. Essas informações serão utilizadas para calcular automaticamente o custo unitário de cada embalagem.',
    itens: ['Potes', 'Caixas', 'Tampas', 'Etiquetas', 'Sacolas'],
    exemplos: [
      {
        titulo: 'Cada embalagem precisa informar',
        linhas: ['• preço pago', '• quantidade comprada'],
      },
    ],
  },
  {
    id: 'bases',
    titulo: 'Bases para Produção',
    opcional: true,
    descricao:
      'Caso sua empresa produza massas, recheios, molhos, caldas ou outros preparos utilizados em várias receitas, importe essas bases antes das fichas técnicas. Caso não utilize bases, basta seguir para o próximo passo.',
  },
  {
    id: 'fichas',
    titulo: 'Fichas Técnicas',
    descricao:
      'Agora importe suas fichas técnicas. As fichas informam apenas quais ingredientes são utilizados e quanto de cada um entra na receita.',
    destaque:
      'As fichas técnicas NÃO informam preço dos ingredientes, preço das embalagens nem quantidade comprada. Essas informações pertencem ao cadastro de Ingredientes e Embalagens. Se um ingrediente ainda não existir, você poderá cadastrá-lo na revisão informando como compra — a quantidade da receita nunca vira quantidade da embalagem.',
  },
  {
    id: 'revisao',
    titulo: 'Revisão',
    descricao:
      'Antes de concluir, revise todas as informações encontradas. O CustoCerto destacará automaticamente apenas os itens que precisam da sua atenção.',
  },
  {
    id: 'precificacao',
    titulo: 'Configuração da Precificação',
    descricao:
      'Após finalizar a importação, ainda será necessário configurar algumas informações do seu negócio. Essas configurações tornam a precificação muito mais precisa.',
  },
];
