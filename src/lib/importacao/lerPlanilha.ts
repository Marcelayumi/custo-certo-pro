import * as XLSX from 'xlsx';

import { detectarIndiceCabecalho } from '@/lib/importacao/detectarCabecalho';

import {

  EXTENSOES_ACEITAS,

  TAMANHO_MAXIMO_ARQUIVO_BYTES,

  type PlanilhaLida,

} from '@/lib/importacao/tiposImportacao';



export type ErroLeituraArquivo = {

  codigo: 'tipo-invalido' | 'tamanho-excedido' | 'arquivo-vazio' | 'leitura-falhou';

  mensagem: string;

};



function extensaoArquivo(nome: string): string {

  const i = nome.lastIndexOf('.');

  return i >= 0 ? nome.slice(i).toLowerCase() : '';

}



export function validarArquivoImportacao(arquivo: File): ErroLeituraArquivo | null {

  const ext = extensaoArquivo(arquivo.name);

  if (!EXTENSOES_ACEITAS.includes(ext as (typeof EXTENSOES_ACEITAS)[number])) {

    return {

      codigo: 'tipo-invalido',

      mensagem: 'Use um arquivo Excel (.xlsx) ou CSV (.csv).',

    };

  }

  if (arquivo.size > TAMANHO_MAXIMO_ARQUIVO_BYTES) {

    return {

      codigo: 'tamanho-excedido',

      mensagem: 'O arquivo é muito grande. O tamanho máximo é 5 MB.',

    };

  }

  if (arquivo.size === 0) {

    return {

      codigo: 'arquivo-vazio',

      mensagem: 'O arquivo está vazio. Escolha outra planilha.',

    };

  }

  return null;

}



function celulaParaTexto(valor: unknown): string {

  if (valor == null) return '';

  if (typeof valor === 'number' && Number.isFinite(valor)) {

    return String(valor);

  }

  return String(valor).trim();

}



/**

 * Lê CSV ou XLSX e devolve cabeçalhos + linhas como mapas coluna → texto.

 * Detecta automaticamente a linha de cabeçalho (não assume linha 1).

 * Não persiste nada — apenas leitura no navegador.

 */

export async function lerPlanilhaArquivo(arquivo: File): Promise<PlanilhaLida> {

  const erro = validarArquivoImportacao(arquivo);

  if (erro) throw new Error(erro.mensagem);



  const buffer = await arquivo.arrayBuffer();

  let workbook: XLSX.WorkBook;

  try {

    workbook = XLSX.read(buffer, { type: 'array', raw: false, codepage: 65001 });

  } catch {

    throw new Error('Não foi possível ler a planilha. Verifique se o arquivo não está corrompido.');

  }



  const nomeAba = workbook.SheetNames[0];

  if (!nomeAba) {

    throw new Error('A planilha não possui abas com dados.');

  }



  const sheet = workbook.Sheets[nomeAba];

  const matriz = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {

    header: 1,

    defval: '',

    blankrows: true,

    raw: false,

  });



  if (!matriz.length) {

    throw new Error('Não encontramos dados na planilha.');

  }



  const { indiceCabecalho } = detectarIndiceCabecalho(matriz);

  const cabecalhoBruto = (matriz[indiceCabecalho] ?? []).map(celulaParaTexto);

  const indicesUteis: number[] = [];

  const cabecalhos: string[] = [];



  cabecalhoBruto.forEach((nome, idx) => {

    if (!nome) return;

    let unico = nome;

    let n = 2;

    while (cabecalhos.includes(unico)) {

      unico = `${nome} (${n})`;

      n += 1;

    }

    cabecalhos.push(unico);

    indicesUteis.push(idx);

  });



  if (cabecalhos.length === 0) {

    throw new Error('Não encontramos cabeçalhos na planilha.');

  }



  const linhas: Record<string, string>[] = [];

  for (let r = indiceCabecalho + 1; r < matriz.length; r += 1) {

    const row = matriz[r] ?? [];

    const mapa: Record<string, string> = {};

    let temConteudo = false;

    indicesUteis.forEach((colIdx, i) => {

      const valor = celulaParaTexto(row[colIdx]);

      mapa[cabecalhos[i]] = valor;

      if (valor) temConteudo = true;

    });

    // No fluxo unitário, linhas vazias são puladas (não encerram a leitura)

    if (temConteudo) linhas.push(mapa);

  }



  return {

    nomeArquivo: arquivo.name,

    cabecalhos,

    linhas,

    totalLinhasArquivo: Math.max(0, matriz.length - indiceCabecalho - 1),

  };

}


