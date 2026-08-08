import * as XLSX from 'xlsx';
import { LINHAS_MODELO_INSUMOS } from '@/lib/importacao/tipos/insumos';

/** Mantém o download legado de ingredientes/embalagens. */
export function baixarPlanilhaModeloInsumos(): void {
  const ws = XLSX.utils.json_to_sheet(LINHAS_MODELO_INSUMOS);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Modelo');
  ws['!cols'] = [
    { wch: 24 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
  ];
  XLSX.writeFile(wb, 'modelo-ingredientes-embalagens-custocerto.xlsx');
}

/**
 * Modelo oficial multiaba — apenas template de orientação.
 * Não altera parser nem regras de importação.
 */
export function baixarPlanilhaModeloOficialCustoCerto(): void {
  const wb = XLSX.utils.book_new();

  const ingredientes = XLSX.utils.json_to_sheet([
    {
      Nome: 'Farinha de Trigo',
      Preço: 25,
      Quantidade: 5,
      Unidade: 'kg',
      Categoria: 'Ingrediente',
    },
    {
      Nome: 'Açúcar Refinado',
      Preço: 8.9,
      Quantidade: 5,
      Unidade: 'kg',
      Categoria: 'Ingrediente',
    },
  ]);
  XLSX.utils.book_append_sheet(wb, ingredientes, 'Ingredientes');

  const embalagens = XLSX.utils.json_to_sheet([
    {
      Nome: 'Pote 250 ml',
      Preço: 45,
      Quantidade: 50,
      Unidade: 'un',
      Categoria: 'Embalagem',
    },
    {
      Nome: 'Tampa Galvanotek',
      Preço: 30,
      Quantidade: 100,
      Unidade: 'un',
      Categoria: 'Embalagem',
    },
  ]);
  XLSX.utils.book_append_sheet(wb, embalagens, 'Embalagens');

  const bases = XLSX.utils.json_to_sheet([
    {
      Produto: 'Massa de Bolo',
      Ingrediente: 'Farinha de Trigo',
      Quantidade: 500,
      Unidade: 'g',
    },
    {
      Produto: 'Massa de Bolo',
      Ingrediente: 'Açúcar Refinado',
      Quantidade: 300,
      Unidade: 'g',
    },
  ]);
  XLSX.utils.book_append_sheet(wb, bases, 'Bases para Produção');

  const fichas = XLSX.utils.json_to_sheet([
    {
      Produto: 'Bolo de Cenoura',
      Ingrediente: 'Farinha de Trigo',
      Quantidade: 400,
      Unidade: 'g',
    },
    {
      Produto: 'Bolo de Cenoura',
      Ingrediente: 'Açúcar Refinado',
      Quantidade: 300,
      Unidade: 'g',
    },
    {
      Produto: 'Bolo de Cenoura',
      Ingrediente: 'Pote 250 ml',
      Quantidade: 1,
      Unidade: 'un',
    },
  ]);
  XLSX.utils.book_append_sheet(wb, fichas, 'Fichas Técnicas');

  const produtos = XLSX.utils.json_to_sheet([
    {
      'Nome do Produto': 'Bolo de Cenoura',
      Categoria: 'Doce',
      'Preço de venda': '',
      Tipo: 'Produto',
    },
  ]);
  XLSX.utils.book_append_sheet(wb, produtos, 'Produtos');

  XLSX.writeFile(wb, 'modelo-oficial-custocerto.xlsx');
}

/** Modelo focado em fichas técnicas (receitas) — template de orientação. */
export function baixarPlanilhaModeloFichasTecnicas(): void {
  const wb = XLSX.utils.book_new();
  const fichas = XLSX.utils.json_to_sheet([
    {
      Produto: 'Bolo de Cenoura',
      Ingrediente: 'Farinha de Trigo',
      Quantidade: 400,
      Unidade: 'g',
    },
    {
      Produto: 'Bolo de Cenoura',
      Ingrediente: 'Açúcar Refinado',
      Quantidade: 300,
      Unidade: 'g',
    },
    {
      Produto: 'Bolo de Cenoura',
      Ingrediente: 'Pote 250 ml',
      Quantidade: 1,
      Unidade: 'un',
    },
    {
      Produto: 'Coxinha',
      Ingrediente: 'Frango desfiado',
      Quantidade: 500,
      Unidade: 'g',
    },
    {
      Produto: 'Coxinha',
      Ingrediente: 'Caixa Delivery',
      Quantidade: 1,
      Unidade: 'un',
    },
  ]);
  XLSX.utils.book_append_sheet(wb, fichas, 'Fichas Técnicas');
  fichas['!cols'] = [{ wch: 22 }, { wch: 22 }, { wch: 12 }, { wch: 10 }];
  XLSX.writeFile(wb, 'modelo-fichas-tecnicas-custocerto.xlsx');
}

export function baixarRelatorioErrosImportacao(
  erros: Array<{ indice: number; nome: string; mensagem: string }>,
): void {
  const linhas = erros.map((e) => ({
    Linha: e.indice + 2,
    Nome: e.nome || '—',
    Erro: e.mensagem,
  }));
  const ws = XLSX.utils.json_to_sheet(
    linhas.length ? linhas : [{ Linha: '', Nome: '', Erro: 'Nenhum erro' }],
  );
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Erros');
  XLSX.writeFile(wb, 'relatorio-erros-importacao-custocerto.xlsx');
}
