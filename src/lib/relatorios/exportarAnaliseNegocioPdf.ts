import { jsPDF } from 'jspdf';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import type { AnaliseCatalogoCompleta } from '@/lib/relatorios/analiseCatalogo';
import {
  formatarValorRanking,
  nomeProdutoDestaque,
  rotuloStatusPendencia,
} from '@/lib/relatorios/analiseCatalogo';
import type { ProximoPasso } from '@/lib/relatorios/proximosPassos';

const MARGEM = 14;
const LARGURA = 182;

function titulo(doc: jsPDF, texto: string, y: number): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(texto, MARGEM, y);
  return y + 8;
}

function secao(doc: jsPDF, texto: string, y: number): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(texto, MARGEM, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  return y + 7;
}

function linha(doc: jsPDF, y: number, esquerda: string, direita?: string): number {
  doc.text(esquerda, MARGEM, y);
  if (direita) {
    doc.text(direita, MARGEM + LARGURA, y, { align: 'right' });
  }
  return y + 6;
}

function paragrafo(doc: jsPDF, y: number, texto: string): number {
  const linhas = doc.splitTextToSize(texto, LARGURA);
  doc.text(linhas, MARGEM, y);
  return y + linhas.length * 5 + 4;
}

function garantirEspaco(doc: jsPDF, y: number, necessario: number): number {
  if (y + necessario > 270) {
    doc.addPage();
    return 20;
  }
  return y;
}

export function exportarAnaliseNegocioPdf(
  analise: AnaliseCatalogoCompleta,
  proximosPassos: ProximoPasso[],
  nomeEmpresa?: string,
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const emissao = format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });

  let y = 18;
  y = titulo(doc, 'Análise do Negócio', y);
  if (nomeEmpresa) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(nomeEmpresa, MARGEM, y);
    y += 6;
  }
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Emitido em ${emissao}`, MARGEM, y);
  doc.setTextColor(0);
  y += 10;

  y = secao(doc, 'Visão geral dos produtos', y);
  const { resumo } = analise;
  const indicadores = [
    ['Produtos cadastrados', String(resumo.cadastrados)],
    ['Produtos produzidos', String(resumo.produzidos)],
    ['Produtos de revenda', String(resumo.revenda)],
    ['Com ficha técnica', String(resumo.comFicha)],
    ['Sem ficha técnica', String(resumo.semFicha)],
    ['Precificados', String(resumo.precificados)],
    ['Pendentes', String(resumo.pendentes)],
    ['Margem baixa', String(resumo.margemBaixa)],
    ['Margem negativa', String(resumo.margemNegativa)],
  ];
  for (const [rotulo, valor] of indicadores) {
    y = linha(doc, y, rotulo, valor);
  }
  y += 4;

  y = garantirEspaco(doc, y, 30);
  y = secao(doc, 'Distribuição por categoria', y);
  const totalCat = analise.porCategoria.reduce((acc, c) => acc + c.quantidade, 0);
  for (const cat of analise.porCategoria.filter((c) => c.quantidade > 0)) {
    const pct = totalCat > 0 ? (cat.quantidade / totalCat) * 100 : 0;
    y = linha(
      doc,
      y,
      cat.rotulo,
      `${cat.quantidade} produtos (${formatarPorcentagem(pct)})`,
    );
  }
  y += 4;

  y = garantirEspaco(doc, y, 40);
  y = secao(doc, 'Destaques das categorias', y);
  const { rankings } = analise;
  if (rankings.maiorMargemMedia) {
    y = linha(
      doc,
      y,
      'Maior margem média',
      `${rankings.maiorMargemMedia.rotulo} (${formatarPorcentagem(rankings.maiorMargemMedia.margemMedia ?? 0)})`,
    );
  }
  if (rankings.menorMargemMedia) {
    y = linha(
      doc,
      y,
      'Menor margem média',
      `${rankings.menorMargemMedia.rotulo} (${formatarPorcentagem(rankings.menorMargemMedia.margemMedia ?? 0)})`,
    );
  } else if (!rankings.comparacaoMargemValida) {
    y = paragrafo(doc, y, 'Ainda não existem categorias suficientes para comparação.');
  }
  if (rankings.maiorQuantidade) {
    y = linha(
      doc,
      y,
      'Maior quantidade',
      `${rankings.maiorQuantidade.rotulo} (${rankings.maiorQuantidade.quantidade})`,
    );
  }
  y += 4;

  y = garantirEspaco(doc, y, 40);
  y = secao(doc, 'Destaques dos produtos', y);
  const { destaquesProdutos } = analise;
  y = linha(
    doc,
    y,
    'Maior margem',
    destaquesProdutos.maiorMargem.produto
      ? `${nomeProdutoDestaque(destaquesProdutos.maiorMargem.produto)} (${formatarValorRanking('margem', destaquesProdutos.maiorMargem.valor)})`
      : '—',
  );
  y = linha(
    doc,
    y,
    'Menor margem',
    destaquesProdutos.menorMargem.produto
      ? `${nomeProdutoDestaque(destaquesProdutos.menorMargem.produto)} (${formatarValorRanking('margem', destaquesProdutos.menorMargem.valor)})`
      : 'Aguardando dados suficientes.',
  );
  y = linha(
    doc,
    y,
    'Mais lucrativo',
    destaquesProdutos.maisLucrativo.produto
      ? `${nomeProdutoDestaque(destaquesProdutos.maisLucrativo.produto)} (${formatarValorRanking('lucro', destaquesProdutos.maisLucrativo.valor)})`
      : '—',
  );
  y = linha(
    doc,
    y,
    'Menos lucrativo',
    destaquesProdutos.menosLucrativo.produto
      ? `${nomeProdutoDestaque(destaquesProdutos.menosLucrativo.produto)} (${formatarValorRanking('lucro', destaquesProdutos.menosLucrativo.valor)})`
      : 'Aguardando dados suficientes.',
  );
  y += 4;

  y = garantirEspaco(doc, y, 30);
  y = secao(doc, 'Produtos que precisam de atenção', y);
  const blocos = [
    { titulo: 'Sem ficha técnica', lista: analise.atencao.semFicha, tipo: 'sem-ficha' as const },
    { titulo: 'Sem preço', lista: analise.atencao.semPreco, tipo: 'sem-preco' as const },
    { titulo: 'Sem categoria', lista: analise.atencao.semCategoria, tipo: 'sem-categoria' as const },
    {
      titulo: 'Custo desatualizado',
      lista: analise.atencao.custoDesatualizado,
      tipo: 'custo-desatualizado' as const,
    },
  ];
  for (const bloco of blocos) {
    if (bloco.lista.length === 0) continue;
    y = garantirEspaco(doc, y, 20);
    doc.setFont('helvetica', 'bold');
    doc.text(`${bloco.titulo} (${bloco.lista.length})`, MARGEM, y);
    doc.setFont('helvetica', 'normal');
    y += 6;
    for (const produto of bloco.lista.slice(0, 10)) {
      y = garantirEspaco(doc, y, 8);
      y = paragrafo(
        doc,
        y,
        `• ${nomeProdutoDestaque(produto)} — ${rotuloStatusPendencia(bloco.tipo)}`,
      );
    }
    y += 2;
  }

  y = garantirEspaco(doc, y, 30);
  y = secao(doc, 'Próximos passos sugeridos', y);
  for (const passo of proximosPassos) {
    y = garantirEspaco(doc, y, 12);
    y = paragrafo(doc, y, `• ${passo.mensagem}`);
  }

  doc.save(`analise-negocio-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
}
