import { colunaPorCampo } from '@/lib/importacao/mapeamentoColunas';
import { parseNumeroPorExtenso } from '@/lib/importacao/correcoesInteligentes/numeroPorExtenso';
import { separarQuantidadeUnidade } from '@/lib/importacao/correcoesInteligentes/separarQuantidadeUnidade';
import {
  formatarQuantidadeExibicao,
  resumirCorrecoes,
  rotuloUnidadeExibicao,
  type CorrecaoInteligente,
  type DetalheLinhaCorrecao,
  type ResultadoAnaliseCorrecoes,
} from '@/lib/importacao/correcoesInteligentes/tiposCorrecoes';
import { parseNumeroBr } from '@/lib/importacao/texto';
import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';
import { CAMPOS_FICHA } from '@/lib/importacao/tipos/fichas';
import { parseFormaEmbalagem } from '@/lib/importacao/insumos/interpretarCompraInsumo';
import { CAMPOS_INSUMO, parseUnidadeImportacao } from '@/lib/importacao/tipos/insumos';

type LinhaFonte = {
  indiceLinha: number;
  valores: Record<string, string>;
  contexto?: string;
  origemItemId?: string;
  detalhe?: DetalheLinhaCorrecao;
};

function lerCampo(
  valores: Record<string, string>,
  porCampo: Record<string, string | null>,
  campoId: string,
): { coluna: string | null; valor: string } {
  const coluna = porCampo[campoId] ?? null;
  if (!coluna) return { coluna: null, valor: '' };
  return { coluna, valor: String(valores[coluna] ?? '').trim() };
}

function idCorrecao(partes: string[]): string {
  return partes.join('::');
}

function analisarLinhaQuantidadeUnidade(
  linha: LinhaFonte,
  porCampo: Record<string, string | null>,
  campoQtd: string,
  campoUnidade: string,
): CorrecaoInteligente[] {
  const out: CorrecaoInteligente[] = [];
  const qtd = lerCampo(linha.valores, porCampo, campoQtd);
  const und = lerCampo(linha.valores, porCampo, campoUnidade);

  // Caso 2 — quantidade + unidade na coluna de quantidade
  if (qtd.coluna && qtd.valor) {
    const separado = separarQuantidadeUnidade(qtd.valor);
    if (separado) {
      const patches = [
        {
          indiceLinha: linha.indiceLinha,
          coluna: qtd.coluna,
          valorOriginal: qtd.valor,
          valorCorrigido: formatarQuantidadeExibicao(separado.quantidade),
        },
      ];
      if (und.coluna) {
        patches.push({
          indiceLinha: linha.indiceLinha,
          coluna: und.coluna,
          valorOriginal: und.valor,
          valorCorrigido: rotuloUnidadeExibicao(separado.unidade),
        });
      }
      out.push({
        id: idCorrecao([linha.origemItemId ?? 'u', String(linha.indiceLinha), 'juntas', qtd.valor]),
        tipo: 'quantidade-unidade-juntas',
        confianca: 'alta',
        estado: 'aceita',
        titulo: 'Quantidade e unidade juntas',
        valorOriginal: qtd.valor,
        valorCorrigidoExibicao: `${formatarQuantidadeExibicao(separado.quantidade)} + ${rotuloUnidadeExibicao(separado.unidade)}`,
        patches,
        contexto: linha.contexto,
        detalhe: linha.detalhe,
        origemItemId: linha.origemItemId,
      });
      return out;
    }
  }

  // Caso 2b — combinação na coluna de unidade
  if (und.coluna && und.valor) {
    const separadoUnd = separarQuantidadeUnidade(und.valor);
    if (separadoUnd && (!qtd.valor || parseNumeroBr(qtd.valor) == null)) {
      const patches = [];
      if (qtd.coluna) {
        patches.push({
          indiceLinha: linha.indiceLinha,
          coluna: qtd.coluna,
          valorOriginal: qtd.valor,
          valorCorrigido: formatarQuantidadeExibicao(separadoUnd.quantidade),
        });
      }
      patches.push({
        indiceLinha: linha.indiceLinha,
        coluna: und.coluna,
        valorOriginal: und.valor,
        valorCorrigido: rotuloUnidadeExibicao(separadoUnd.unidade),
      });
      out.push({
        id: idCorrecao([
          linha.origemItemId ?? 'u',
          String(linha.indiceLinha),
          'juntas-und',
          und.valor,
        ]),
        tipo: 'quantidade-unidade-juntas',
        confianca: 'alta',
        estado: 'aceita',
        titulo: 'Quantidade e unidade juntas',
        valorOriginal: und.valor,
        valorCorrigidoExibicao: `${formatarQuantidadeExibicao(separadoUnd.quantidade)} + ${rotuloUnidadeExibicao(separadoUnd.unidade)}`,
        patches,
        contexto: linha.contexto,
        detalhe: linha.detalhe,
        origemItemId: linha.origemItemId,
      });
      return out;
    }

    // Caso 2c — unidade com comprimento embutido e quantidade já numérica (ex.: qtd=10, und="rolo 10m")
    if (separadoUnd && qtd.valor && parseNumeroBr(qtd.valor) != null) {
      const canonico = rotuloUnidadeExibicao(separadoUnd.unidade);
      out.push({
        id: idCorrecao([
          linha.origemItemId ?? 'u',
          String(linha.indiceLinha),
          'und-norm-emb',
          und.valor,
        ]),
        tipo: 'unidade-normalizada',
        confianca: 'alta',
        estado: 'aceita',
        titulo: 'Unidade normalizada',
        valorOriginal: und.valor,
        valorCorrigidoExibicao: canonico,
        patches: [
          {
            indiceLinha: linha.indiceLinha,
            coluna: und.coluna,
            valorOriginal: und.valor,
            valorCorrigido: canonico,
          },
        ],
        contexto: linha.contexto,
        detalhe: linha.detalhe,
        origemItemId: linha.origemItemId,
      });
      return out;
    }
  }

  // Caso 1 — quantidade por extenso / fração
  if (qtd.coluna && qtd.valor) {
    const numerico = parseNumeroBr(qtd.valor);
    if (numerico == null) {
      const porExtenso = parseNumeroPorExtenso(qtd.valor);
      if (porExtenso != null && porExtenso > 0) {
        out.push({
          id: idCorrecao([
            linha.origemItemId ?? 'u',
            String(linha.indiceLinha),
            'extenso',
            qtd.valor,
          ]),
          tipo: 'quantidade-extenso',
          confianca: 'alta',
          estado: 'aceita',
          titulo: 'Quantidade por extenso',
          valorOriginal: qtd.valor,
          valorCorrigidoExibicao: formatarQuantidadeExibicao(porExtenso),
          patches: [
            {
              indiceLinha: linha.indiceLinha,
              coluna: qtd.coluna,
              valorOriginal: qtd.valor,
              valorCorrigido: formatarQuantidadeExibicao(porExtenso),
            },
          ],
          contexto: linha.contexto,
          detalhe: linha.detalhe,
          origemItemId: linha.origemItemId,
        });
      } else {
        out.push({
          id: idCorrecao([
            linha.origemItemId ?? 'u',
            String(linha.indiceLinha),
            'qtd-inv',
            qtd.valor,
          ]),
          tipo: 'quantidade-invalida',
          confianca: 'baixa',
          estado: 'pendente',
          titulo: 'Quantidade não reconhecida',
          valorOriginal: qtd.valor,
          valorCorrigidoExibicao: '—',
          patches: [],
          contexto: linha.contexto,
          detalhe: linha.detalhe,
          origemItemId: linha.origemItemId,
        });
      }
    }
  } else if (qtd.coluna && !qtd.valor) {
    out.push({
      id: idCorrecao([linha.origemItemId ?? 'u', String(linha.indiceLinha), 'qtd-vazia']),
      tipo: 'quantidade-vazia',
      confianca: 'baixa',
      estado: 'pendente',
      titulo: 'Quantidade vazia',
      valorOriginal: '(vazio)',
      valorCorrigidoExibicao: '—',
      patches: [],
      contexto: linha.contexto,
      detalhe: linha.detalhe,
      origemItemId: linha.origemItemId,
    });
  }

  // Casos 3 e 4 — unidade
  if (und.coluna && und.valor) {
    const parseada = parseUnidadeImportacao(und.valor);
    // Formas de embalagem (rolo, pacote, caixa…) → contagem em unidades.
    // Evita unidade-escolha cair em "m"/"mm" e zerar custo na ficha (ex.: Fita de Cetim).
    const formaEmbalagem = !parseada ? parseFormaEmbalagem(und.valor) : null;
    if (parseada) {
      const canonico = rotuloUnidadeExibicao(parseada);
      if (und.valor.trim() !== canonico) {
        out.push({
          id: idCorrecao([
            linha.origemItemId ?? 'u',
            String(linha.indiceLinha),
            'und-norm',
            und.valor,
          ]),
          tipo: 'unidade-normalizada',
          confianca: 'alta',
          estado: 'aceita',
          titulo: 'Unidade normalizada',
          valorOriginal: und.valor,
          valorCorrigidoExibicao: canonico,
          patches: [
            {
              indiceLinha: linha.indiceLinha,
              coluna: und.coluna,
              valorOriginal: und.valor,
              valorCorrigido: canonico,
            },
          ],
          contexto: linha.contexto,
          detalhe: linha.detalhe,
          origemItemId: linha.origemItemId,
        });
      }
    } else if (formaEmbalagem) {
      const canonico = rotuloUnidadeExibicao('unidade');
      out.push({
        id: idCorrecao([
          linha.origemItemId ?? 'u',
          String(linha.indiceLinha),
          'und-forma-emb',
          und.valor,
        ]),
        tipo: 'unidade-normalizada',
        confianca: 'alta',
        estado: 'aceita',
        titulo: 'Forma de embalagem → unidades',
        valorOriginal: und.valor,
        valorCorrigidoExibicao: `${canonico} (${formaEmbalagem.rotulo})`,
        patches: [
          {
            indiceLinha: linha.indiceLinha,
            coluna: und.coluna,
            valorOriginal: und.valor,
            valorCorrigido: canonico,
          },
        ],
        contexto: linha.contexto,
        detalhe: linha.detalhe,
        origemItemId: linha.origemItemId,
      });
    } else {
      out.push({
        id: idCorrecao([
          linha.origemItemId ?? 'u',
          String(linha.indiceLinha),
          'und-escolha',
          und.valor,
        ]),
        tipo: 'unidade-escolha',
        confianca: 'baixa',
        estado: 'pendente',
        titulo: 'Não conseguimos identificar a unidade',
        valorOriginal: und.valor,
        valorCorrigidoExibicao: '—',
        unidadeBruta: und.valor,
        patches: [
          {
            indiceLinha: linha.indiceLinha,
            coluna: und.coluna,
            valorOriginal: und.valor,
            valorCorrigido: '',
          },
        ],
        contexto: linha.contexto,
        detalhe: linha.detalhe,
        origemItemId: linha.origemItemId,
      });
    }
  } else if (und.coluna && !und.valor && qtd.valor) {
    out.push({
      id: idCorrecao([linha.origemItemId ?? 'u', String(linha.indiceLinha), 'und-vazia']),
      tipo: 'unidade-escolha',
      confianca: 'baixa',
      estado: 'pendente',
      titulo: 'Não conseguimos identificar a unidade',
      valorOriginal: '(vazio)',
      valorCorrigidoExibicao: '—',
      unidadeBruta: '',
      patches: [
        {
          indiceLinha: linha.indiceLinha,
          coluna: und.coluna!,
          valorOriginal: '',
          valorCorrigido: '',
        },
      ],
      contexto: linha.contexto,
      detalhe: linha.detalhe,
      origemItemId: linha.origemItemId,
    });
  }

  return out;
}

export function analisarCorrecoesFichas(input: {
  linhas: Record<string, string>[];
  mapeamento: MapeamentoColunas;
  origemItemId?: string;
  contextoPorLinha?: (indice: number, valores: Record<string, string>) => string | undefined;
}): ResultadoAnaliseCorrecoes {
  const porCampo = colunaPorCampo(input.mapeamento);
  const correcoes: CorrecaoInteligente[] = [];

  input.linhas.forEach((valores, indiceLinha) => {
    const temAlgo = Object.values(valores).some((v) => String(v ?? '').trim());
    if (!temAlgo) return;

    const ing = lerCampo(valores, porCampo, CAMPOS_FICHA.ingrediente).valor;
    const prod = lerCampo(valores, porCampo, CAMPOS_FICHA.produto).valor;
    if (!ing && !prod) return;

    const qtdValor = lerCampo(valores, porCampo, CAMPOS_FICHA.quantidade).valor;
    const undValor = lerCampo(valores, porCampo, CAMPOS_FICHA.unidade).valor;
    const detalhe: DetalheLinhaCorrecao = {
      produto: prod,
      ingrediente: ing,
      quantidade: qtdValor,
      unidade: undValor,
      indiceLinha,
    };

    const contexto =
      input.contextoPorLinha?.(indiceLinha, valores) ??
      ([prod, ing].filter(Boolean).join(' · ') || undefined);

    correcoes.push(
      ...analisarLinhaQuantidadeUnidade(
        {
          indiceLinha,
          valores,
          contexto,
          detalhe,
          origemItemId: input.origemItemId,
        },
        porCampo,
        CAMPOS_FICHA.quantidade,
        CAMPOS_FICHA.unidade,
      ),
    );
  });

  return { correcoes, resumo: resumirCorrecoes(correcoes) };
}

export function analisarCorrecoesInsumos(input: {
  linhas: Record<string, string>[];
  mapeamento: MapeamentoColunas;
}): ResultadoAnaliseCorrecoes {
  const porCampo = colunaPorCampo(input.mapeamento);
  const correcoes: CorrecaoInteligente[] = [];

  input.linhas.forEach((valores, indiceLinha) => {
    const nome = lerCampo(valores, porCampo, CAMPOS_INSUMO.nome).valor;
    if (!nome) return;

    const qtdValor = lerCampo(valores, porCampo, CAMPOS_INSUMO.quantidade).valor;
    const undValor = lerCampo(valores, porCampo, CAMPOS_INSUMO.unidade).valor;
    const detalhe: DetalheLinhaCorrecao = {
      produto: '',
      ingrediente: nome,
      quantidade: qtdValor,
      unidade: undValor,
      indiceLinha,
    };

    correcoes.push(
      ...analisarLinhaQuantidadeUnidade(
        {
          indiceLinha,
          valores,
          contexto: nome,
          detalhe,
        },
        porCampo,
        CAMPOS_INSUMO.quantidade,
        CAMPOS_INSUMO.unidade,
      ),
    );
  });

  return { correcoes, resumo: resumirCorrecoes(correcoes) };
}
