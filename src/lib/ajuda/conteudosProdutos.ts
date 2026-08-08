import type { ConteudoTooltipAjuda } from '@/components/ui/TooltipAjuda';

export const AJUDA_BASE_PRODUCAO: ConteudoTooltipAjuda = {
  titulo: 'Base para Produção',
  texto:
    'São preparações produzidas por você e utilizadas na fabricação de outros produtos.',
  exemplos: ['Brigadeiro', 'Ganache', 'Recheios', 'Molhos', 'Caldas', 'Massa de pizza'],
  complemento:
    'Cada base possui sua própria ficha técnica e depois pode ser utilizada em diversas receitas.\n\nAssim, quando o custo da base for atualizado, todos os produtos que utilizam essa preparação serão recalculados automaticamente.',
};
