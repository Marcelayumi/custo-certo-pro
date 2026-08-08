import type { ConteudoTooltipAjuda } from '@/components/ui/TooltipAjuda';

export const AJUDA_MARGEM: ConteudoTooltipAjuda = {
  titulo: 'Margem',
  texto:
    'A margem representa qual porcentagem do preço de venda permanece como lucro após pagar os custos do produto.',
  exemplo:
    'Se um produto é vendido por R$ 20,00 e gera R$ 8,00 de lucro, sua margem é de 40%.',
  complemento: 'Quanto maior a margem, maior é o retorno obtido sobre cada venda.',
};

export const AJUDA_MARKUP: ConteudoTooltipAjuda = {
  titulo: 'Markup',
  texto:
    'O markup representa quanto o preço de venda está acima do custo de produção.\n\nEle é utilizado para formar o preço do produto e não deve ser confundido com a margem.',
  exemplo: 'Um produto que custa R$ 10,00 e é vendido por R$ 15,00 possui markup de 50%.',
  complemento:
    'No dia a dia, a margem costuma ser o indicador mais utilizado para acompanhar a rentabilidade do negócio.',
};
