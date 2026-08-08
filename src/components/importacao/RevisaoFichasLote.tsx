import { useMemo, useState, useEffect } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { AssistenteImportacao } from '@/components/importacao/AssistenteImportacao';
import {
  IconeStatusImportacao,
  classeTextoStatusImportacao,
} from '@/components/importacao/IconeStatusImportacao';
import { AjudaClassificacaoProduto } from '@/components/importacao/onboarding/AjudaClassificacaoProduto';
import { BlocoAcaoNecessariaFicha } from '@/components/importacao/BlocoAcaoNecessariaFicha';
import { ConquistasImportacao } from '@/components/importacao/onboarding/ConquistasImportacao';
import { MENSAGENS_ASSISTENTE_ETAPA } from '@/components/importacao/onboarding/mensagensOnboardingImportacao';
import {
  EscopoImportacaoFichas,
  TransparenciaInterpretacaoFicha,
} from '@/components/importacao/TransparenciaInterpretacaoFicha';
import { ModalCadastroInsumo } from '@/components/ingredientes/ModalCadastroInsumo';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { InsumoInput } from '@/hooks/useInsumos';
import { cn } from '@/lib/utils';
import {
  chaveUnidadeBruta,
  contagemFichasLote,
  descreverAcaoLoteFichas,
  fichaLoteEstaPronta,
  fichaLotePodePreparar,
  listarAcoesLoteDisponiveis,
  listarItensAfetadosAcaoLote,
  recalcularStatusFicha,
  type AcaoLoteFichas,
  type FichaLoteCard,
} from '@/lib/importacao/lote';
import {
  classeBadgeRevisao,
  classeBordaCardRevisao,
  montarApresentacaoCard,
  tituloSituacaoFichaRevisao,
  type CartaoPendenciaRevisao,
  type ItemSituacaoRevisao,
} from '@/lib/importacao/lote/apresentacaoRevisaoFicha';
import type { LinhaFichaLote } from '@/lib/importacao/lote/tiposLote';
import type { InsumoCompraRef } from '@/lib/importacao/lote/statusIngredienteRevisao';
import type {
  DecisaoInsumoAusente,
  DecisaoProdutoAusente,
  MapeamentoColunas,
} from '@/lib/importacao/tiposImportacao';
import { normalizarTexto } from '@/lib/importacao/texto';
import { getUnidadeAbreviada } from '@/lib/formatters';
import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';
import {
  descarteParaCartaoPendencia,
  descartesVisiveisNaRevisao,
  type DescarteImportacao,
} from '@/lib/importacao/descartesImportacao';
import { homologLog, homologWarn } from '@/lib/importacao/lote/homologImportLog';
import { logPipelineEtapa } from '@/lib/importacao/lote/homologPipelineAudit';

const UNIDADES_OPCOES: UnidadeCompra[] = ['g', 'kg', 'ml', 'L', 'unidade', 'mm', 'cm', 'm'];

type RevisaoFichasLoteProps = {
  cards: FichaLoteCard[];
  linhasOrfas?: LinhaFichaLote[];
  /** Descartes rastreados na importação — nunca silenciosos. */
  descartes?: DescarteImportacao[];
  mapeamento: MapeamentoColunas;
  onCardsChange: (cards: FichaLoteCard[]) => void;
  insumosExistentes: Array<{ id: string; nome: string; unidade_base?: string }>;
  /** Cadastro completo para distinguir "pronto" vs "compra pendente". */
  insumosCompraPorId?: Map<string, InsumoCompraRef>;
  produtosExistentes: Array<{ id: string; nome: string }>;
  onVoltar: () => void;
  onConfirmarAcaoLote: (acao: AcaoLoteFichas) => Promise<void>;
  onPrepararImportacao: () => void;
  onImportarProntas: () => void;
  preparando?: boolean;
  /** Cria ingrediente via API normal (com dados de compra). */
  onCriarInsumo: (input: InsumoInput) => Promise<{ id: string; nome: string }>;
};

function ListaResumo({
  itens,
  pendencias,
  recomendacoes,
  compacto,
}: {
  itens?: ItemSituacaoRevisao[];
  pendencias?: ItemSituacaoRevisao[];
  recomendacoes?: ItemSituacaoRevisao[];
  compacto?: boolean;
}) {
  const listaPend = pendencias ?? itens?.filter((i) => i.natureza === 'pendencia') ?? [];
  const listaRec = recomendacoes ?? itens?.filter((i) => i.natureza === 'recomendacao') ?? [];
  const listaInfo =
    itens?.filter((i) => i.natureza === 'info' || (!i.natureza && i.nivel === 'ok')) ?? [];

  if (compacto) {
    const partes: string[] = [];
    if (listaPend.length > 0) {
      partes.push(
        listaPend.length === 1 ? '1 ação necessária' : `${listaPend.length} ações necessárias`,
      );
    }
    if (listaRec.length > 0) {
      partes.push(
        listaRec.length === 1
          ? '1 recomendação'
          : `${listaRec.length} recomendações`,
      );
    }
    if (partes.length === 0 && listaInfo.length > 0) {
      return (
        <ul className="space-y-1.5">
          {listaInfo.slice(0, 3).map((item) => (
            <li
              key={item.texto}
              className={cn(
                'flex items-start gap-2 text-sm leading-snug',
                classeTextoStatusImportacao(item.nivel),
              )}
            >
              <IconeStatusImportacao nivel={item.nivel} className="mt-0.5" />
              <span>{item.texto}</span>
            </li>
          ))}
        </ul>
      );
    }
    if (partes.length === 0) return null;
    return (
      <p className="text-sm text-muted-foreground flex items-center gap-2">
        <IconeStatusImportacao
          nivel={listaPend.length > 0 ? 'bloqueio' : 'atencao'}
          size={14}
        />
        {partes.join(' · ')}
      </p>
    );
  }

  const temGrupos = listaPend.length > 0 || listaRec.length > 0;
  if (!temGrupos && (!itens || itens.length === 0)) return null;

  return (
    <div className="space-y-3">
      {listaPend.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-critical-surface-foreground">
            Ações necessárias ({listaPend.length})
          </p>
          <ul className="space-y-1.5">
            {listaPend.map((item) => (
              <li
                key={item.texto}
                className={cn(
                  'flex items-start gap-2 text-sm leading-snug',
                  classeTextoStatusImportacao(item.nivel),
                )}
              >
                <IconeStatusImportacao nivel={item.nivel} className="mt-0.5" />
                <span>{item.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {listaRec.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-attention-surface-foreground">
            Recomendações ({listaRec.length})
          </p>
          <ul className="space-y-1.5">
            {listaRec.map((item) => (
              <li
                key={item.texto}
                className={cn(
                  'flex items-start gap-2 text-sm leading-snug',
                  classeTextoStatusImportacao('atencao'),
                )}
              >
                <IconeStatusImportacao nivel="atencao" className="mt-0.5" />
                <span>{item.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {!temGrupos && itens
        ? (
            <ul className="space-y-1.5">
              {itens.map((item) => (
                <li
                  key={item.texto}
                  className={cn(
                    'flex items-start gap-2 text-sm leading-snug',
                    classeTextoStatusImportacao(item.nivel),
                  )}
                >
                  <IconeStatusImportacao nivel={item.nivel} className="mt-0.5" />
                  <span>{item.texto}</span>
                </li>
              ))}
            </ul>
          )
        : listaInfo.length > 0 && temGrupos
          ? (
              <ul className="space-y-1.5">
                {listaInfo.map((item) => (
                  <li
                    key={item.texto}
                    className={cn(
                      'flex items-start gap-2 text-sm leading-snug',
                      classeTextoStatusImportacao(item.nivel),
                    )}
                  >
                    <IconeStatusImportacao nivel={item.nivel} className="mt-0.5" />
                    <span>{item.texto}</span>
                  </li>
                ))}
              </ul>
            )
          : null}
    </div>
  );
}

function ContextoLinha({ cartao }: { cartao: CartaoPendenciaRevisao }) {
  const { contexto } = cartao;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs rounded-md bg-background/70 px-3 py-2 border">
      <dt className="text-muted-foreground">Ingrediente</dt>
      <dd className="font-medium text-foreground">{contexto.ingrediente}</dd>
      <dt className="text-muted-foreground">Quantidade</dt>
      <dd className="font-medium text-foreground tabular-nums">{contexto.quantidade}</dd>
      <dt className="text-muted-foreground">Unidade</dt>
      <dd className="font-medium text-foreground">{contexto.unidade}</dd>
      {contexto.preco ? (
        <>
          <dt className="text-muted-foreground">Preço</dt>
          <dd className="font-medium text-foreground">{contexto.preco}</dd>
        </>
      ) : null}
      {contexto.numeroLinha ? (
        <>
          <dt className="text-muted-foreground">Linha</dt>
          <dd className="text-muted-foreground">{contexto.numeroLinha}</dd>
        </>
      ) : null}
    </dl>
  );
}

export function RevisaoFichasLote({
  cards,
  linhasOrfas = [],
  descartes = [],
  mapeamento,
  onCardsChange,
  insumosExistentes,
  insumosCompraPorId,
  produtosExistentes,
  onVoltar,
  onConfirmarAcaoLote,
  onPrepararImportacao,
  onImportarProntas,
  preparando = false,
  onCriarInsumo,
}: RevisaoFichasLoteProps) {
  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const [acaoLotePendente, setAcaoLotePendente] = useState<AcaoLoteFichas | null>(null);
  const [executandoAcao, setExecutandoAcao] = useState(false);
  const [aplicarTodosPorUnidade, setAplicarTodosPorUnidade] = useState<Record<string, boolean>>(
    {},
  );
  const [modalInsumo, setModalInsumo] = useState<{
    cardId: string;
    nome: string;
    quantidadeUtilizada: number;
    unidadeUtilizada: string;
    categoria: 'ingrediente' | 'embalagem';
  } | null>(null);
  const [salvandoInsumo, setSalvandoInsumo] = useState(false);
  const contagem = contagemFichasLote(cards);
  const pendenciasDescarte = useMemo(
    () => descartesVisiveisNaRevisao(descartes),
    [descartes],
  );

  useEffect(() => {
    logPipelineEtapa('UI RevisaoFichasLote (props recebidas)', {
      qtd: cards.length,
      nomes: cards.map((c) => c.nomeProduto),
      extra: {
        contagemTotal: contagem.total,
        contagemProntas: contagem.prontas,
        qtdLinhasOrfas: linhasOrfas.length,
        importarDesabilitado: contagem.prontas === 0,
      },
    });
    homologLog('10. RevisaoFichasLote props.cards', {
      qtdCards: cards.length,
      'props.cards.length': cards.length,
      nomesCards: cards.map((c) => c.nomeProduto),
      contagemTotal: contagem.total,
      contagemProntas: contagem.prontas,
      qtdLinhasOrfas: linhasOrfas.length,
      chavesMapeamento: Object.entries(mapeamento)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}→${v}`),
      uiMostra: {
        fichasAnalisadas: contagem.total,
        fichasProntas: contagem.prontas,
        importarDesabilitado: contagem.prontas === 0,
      },
    });
    if (cards.length === 0) {
      homologWarn('10. RevisaoFichasLote com ZERO cards', {
        variavelResponsavel: 'props.cards (= cardsFicha na Central)',
        arquivo: 'RevisaoFichasLote.tsx',
        textoUI: '0 fichas analisadas / 0 fichas prontas',
      });
    }
  }, [cards, contagem.prontas, contagem.total, linhasOrfas.length, mapeamento]);

  const podePreparar = cards.some((c) => fichaLotePodePreparar(c, mapeamento));
  const ocupado = preparando || executandoAcao || salvandoInsumo;
  const precisamAtencao = contagem.pendentes + contagem.erros;
  const acoesLoteDisponiveis = useMemo(() => listarAcoesLoteDisponiveis(cards), [cards]);

  const atualizarCard = (id: string, patch: Partial<FichaLoteCard>) => {
    onCardsChange(
      cards.map((c) => {
        if (c.id !== id) return c;
        return recalcularStatusFicha({ ...c, ...patch }, mapeamento, insumosExistentes);
      }),
    );
  };

  const vincularInsumoCriado = (cardId: string, nomeOriginal: string, criado: { id: string; nome: string }) => {
    const chave = normalizarTexto(nomeOriginal);
    onCardsChange(
      cards.map((c) => {
        if (c.id !== cardId) return c;
        const decisoesInsumos = {
          ...c.decisoesInsumos,
          [chave]: { decisao: 'selecionar' as const, insumoSelecionadoId: criado.id },
        };
        const linhas = c.linhas.map((l) => {
          if (!l.insumoAusenteNome || normalizarTexto(l.insumoAusenteNome) !== chave) {
            return l;
          }
          return {
            ...l,
            insumoAusenteNome: undefined,
            decisaoInsumoAusente: undefined,
            insumoSelecionadoId: criado.id,
            avisos: l.avisos.filter((a) => a.codigo !== 'insumo-nao-encontrado'),
            status: 'ok' as const,
            // Preserva registro (quantidade/unidade da receita) intacto
            registro: l.registro,
          };
        });
        return recalcularStatusFicha({ ...c, linhas, decisoesInsumos }, mapeamento, insumosExistentes);
      }),
    );
  };

  const abrirModalCriarInsumo = (card: FichaLoteCard, nome: string) => {
    const chave = normalizarTexto(nome);
    const linha =
      card.linhas.find(
        (l) => l.insumoAusenteNome && normalizarTexto(l.insumoAusenteNome) === chave,
      ) ?? card.linhas.find((l) => l.registro && normalizarTexto(l.registro.nomeInsumo) === chave);
    setModalInsumo({
      cardId: card.id,
      nome,
      quantidadeUtilizada: linha?.registro?.quantidade ?? 0,
      unidadeUtilizada: linha?.registro?.unidade
        ? getUnidadeAbreviada(linha.registro.unidade)
        : '',
      categoria: linha?.registro?.papelItem === 'embalagem' ? 'embalagem' : 'ingrediente',
    });
  };

  const definirUnidade = (
    card: FichaLoteCard,
    unidadeBruta: string,
    unidade: UnidadeCompra,
    aplicarTodos: boolean,
  ) => {
    const chave = chaveUnidadeBruta(unidadeBruta);
    const novas: Record<string, UnidadeCompra> = {
      ...card.decisoesUnidades,
      [chave]: unidade,
    };
    if (aplicarTodos) {
      for (const pend of card.pendencias) {
        if (pend.tipo === 'unidade-desconhecida' && pend.unidadeBruta) {
          novas[chaveUnidadeBruta(pend.unidadeBruta)] = unidade;
        }
      }
    }
    atualizarCard(card.id, { decisoesUnidades: novas });
  };

  const confirmarAcaoLote = async () => {
    if (!acaoLotePendente || executandoAcao) return;
    const acao = acaoLotePendente;
    setExecutandoAcao(true);
    try {
      await onConfirmarAcaoLote(acao);
      setAcaoLotePendente(null);
    } finally {
      setExecutandoAcao(false);
    }
  };

  const mensagemAssistente =
    precisamAtencao > 0
      ? MENSAGENS_ASSISTENTE_ETAPA.revisao
      : ([
          'Estamos quase terminando.',
          contagem.prontas === 1
            ? '1 ficha pronta para importar.'
            : `${contagem.prontas} fichas prontas para importar.`,
        ] as const);

  return (
    <div className="space-y-4">
      <AssistenteImportacao
        mensagem={mensagemAssistente}
        semantico={precisamAtencao > 0 ? 'attention' : 'positive'}
      />

      <EscopoImportacaoFichas />

      <ConquistasImportacao
        itens={[
          { id: 'total', texto: `${contagem.total} fichas analisadas` },
          ...(contagem.prontas > 0
            ? [{ id: 'prontas', texto: `${contagem.prontas} fichas prontas` }]
            : []),
        ]}
      />

      {precisamAtencao > 0 ? (
        <p className="text-sm text-attention-surface-foreground flex items-center gap-1.5">
          <IconeStatusImportacao nivel="atencao" />
          {precisamAtencao} ficha{precisamAtencao === 1 ? '' : 's'} ainda precisa
          {precisamAtencao === 1 ? '' : 'm'} da sua atenção
        </p>
      ) : null}

      {cards.some(
        (c) =>
          c.classificacaoReceita?.precisaConfirmar &&
          !c.classificacaoConfirmada &&
          c.status !== 'ignorada',
      ) ? (
        <AjudaClassificacaoProduto />
      ) : null}

      {cards.some(
        (c) =>
          c.classificacaoReceita?.precisaConfirmar &&
          !c.classificacaoConfirmada &&
          c.status !== 'ignorada',
      ) ? (
        <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Como vamos cadastrar suas receitas
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Confirme se cada receita é vendida ao cliente ou usada para preparar outros
              produtos.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b">
                  <th className="py-1.5 pr-2 font-medium">Receita</th>
                  <th className="py-1.5 font-medium">Classificação</th>
                </tr>
              </thead>
              <tbody>
                {cards
                  .filter(
                    (c) =>
                      c.classificacaoReceita?.precisaConfirmar &&
                      !c.classificacaoConfirmada &&
                      c.status !== 'ignorada',
                  )
                  .map((card) => {
                    const atual =
                      card.classificacaoConfirmada ??
                      card.classificacaoReceita?.tipo ??
                      'produto-final';
                    return (
                      <tr key={`class-${card.id}`} className="border-b border-border/50">
                        <td className="py-2 pr-2 align-middle font-medium text-foreground">
                          {card.nomeProduto}
                        </td>
                        <td className="py-2 align-middle">
                          <Select
                            value={atual}
                            onValueChange={(v) => {
                              const tipo = v as 'produto-final' | 'base-producao';
                              onCardsChange(
                                cards.map((c) =>
                                  c.id === card.id
                                    ? recalcularStatusFicha(
                                        {
                                          ...c,
                                          classificacaoConfirmada: tipo,
                                          classificacaoReceita: c.classificacaoReceita
                                            ? {
                                                ...c.classificacaoReceita,
                                                tipo,
                                                precisaConfirmar: false,
                                                motivo: 'Confirmado por você',
                                              }
                                            : c.classificacaoReceita,
                                        },
                                        mapeamento,
                                        insumosExistentes,
                                      )
                                    : c,
                                ),
                              );
                            }}
                          >
                            <SelectTrigger className="h-8 text-xs max-w-[220px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="produto-final">Produto final</SelectItem>
                              <SelectItem value="base-producao">
                                Base para Produção
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={ocupado}
              onClick={() => {
                onCardsChange(
                  cards.map((c) => {
                    if (
                      !c.classificacaoReceita?.precisaConfirmar ||
                      c.classificacaoConfirmada ||
                      c.status === 'ignorada'
                    ) {
                      return c;
                    }
                    return recalcularStatusFicha(
                      {
                        ...c,
                        classificacaoConfirmada: 'produto-final',
                        classificacaoReceita: {
                          ...c.classificacaoReceita,
                          tipo: 'produto-final',
                          precisaConfirmar: false,
                          motivo: 'Confirmado em lote',
                        },
                      },
                      mapeamento,
                      insumosExistentes,
                    );
                  }),
                );
              }}
            >
              Definir como Produto final
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={ocupado}
              onClick={() => {
                onCardsChange(
                  cards.map((c) => {
                    if (
                      !c.classificacaoReceita?.precisaConfirmar ||
                      c.classificacaoConfirmada ||
                      c.status === 'ignorada'
                    ) {
                      return c;
                    }
                    return recalcularStatusFicha(
                      {
                        ...c,
                        classificacaoConfirmada: 'base-producao',
                        classificacaoReceita: {
                          ...c.classificacaoReceita,
                          tipo: 'base-producao',
                          precisaConfirmar: false,
                          motivo: 'Confirmado em lote',
                        },
                      },
                      mapeamento,
                      insumosExistentes,
                    );
                  }),
                );
              }}
            >
              Definir como Base para Produção
            </Button>
          </div>
        </div>
      ) : null}

      {pendenciasDescarte.length > 0 ? (
        <div className="space-y-3" data-testid="pendencias-descarte-importacao">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Pendências da Importação
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Algumas linhas não puderam ser importadas como estavam. Cada uma permanece
              visível abaixo com o motivo e como resolver.
            </p>
          </div>
          {pendenciasDescarte.map((d) => {
            const cartao = descarteParaCartaoPendencia(d);
            const ctaVoltar =
              d.cta === 'revisar-mapeamento' || d.cta === 'revisar-estrutura';
            return (
              <BlocoAcaoNecessariaFicha key={d.id} cartao={cartao}>
                <ContextoLinha cartao={cartao} />
                {d.cta !== 'nenhuma' && d.rotuloCta ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={ctaVoltar ? 'default' : 'outline'}
                    className="mt-1"
                    onClick={() => {
                      if (ctaVoltar) onVoltar();
                    }}
                  >
                    {d.rotuloCta}
                  </Button>
                ) : null}
              </BlocoAcaoNecessariaFicha>
            );
          })}
        </div>
      ) : null}

      {linhasOrfas.length > 0 ? (
        <div className="rounded-lg border border-critical-surface-foreground/30 bg-critical-surface/10 p-3 text-sm">
          <p className="font-medium text-critical-surface-foreground flex items-center gap-2">
            <IconeStatusImportacao nivel="bloqueio" />
            {linhasOrfas.length} linha{linhasOrfas.length === 1 ? '' : 's'} sem produto
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Essas linhas não geram ficha. Inclua o nome do produto na planilha para importá-las.
          </p>
        </div>
      ) : null}

      {acoesLoteDisponiveis.length > 0 ? (
        <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">Resolva mais rápido</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Encontramos ações que podem resolver vários itens de uma vez.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {acoesLoteDisponiveis.map((item) => (
              <Button
                key={item.acao.tipo}
                type="button"
                size="sm"
                variant={
                  item.protagonismo === 'primaria'
                    ? 'default'
                    : item.protagonismo === 'secundaria'
                      ? 'ghost'
                      : 'outline'
                }
                className={cn(
                  item.protagonismo === 'secundaria' && 'text-muted-foreground',
                )}
                disabled={ocupado}
                onClick={() => setAcaoLotePendente(item.acao)}
              >
                {item.rotulo}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
        {[...cards]
          .sort((a, b) => {
            // Primeiro o que precisa de atenção; prontos por último
            const apA = montarApresentacaoCard(a, mapeamento, insumosCompraPorId ?? new Map());
            const apB = montarApresentacaoCard(b, mapeamento, insumosCompraPorId ?? new Map());
            const aOk = apA.badge === 'pronta' ? 1 : 0;
            const bOk = apB.badge === 'pronta' ? 1 : 0;
            if (aOk !== bOk) return aOk - bOk;
            return apB.resumoPendencias.length - apA.resumoPendencias.length;
          })
          .map((card) => {
          const expandido = expandidoId === card.id;
          const apresentacao = montarApresentacaoCard(
            card,
            mapeamento,
            insumosCompraPorId ?? new Map(),
          );
          const visualmentePronta = apresentacao.badge === 'pronta';
          const nAcoes = apresentacao.resumoPendencias.length;
          const temAcao =
            nAcoes > 0 ||
            apresentacao.cartoesPendencia.length > 0 ||
            !card.produtoEncontrado ||
            apresentacao.insumosParaCriar.length > 0;

          return (
            <div
              key={card.id}
              className={cn('rounded-lg border px-4 py-3', classeBordaCardRevisao(apresentacao.badge))}
            >
              <button
                type="button"
                className="flex w-full items-start gap-2 text-left"
                onClick={() => setExpandidoId(expandido ? null : card.id)}
              >
                {expandido ? (
                  <ChevronDown size={16} className="mt-1 shrink-0" />
                ) : (
                  <ChevronRight size={16} className="mt-1 shrink-0" />
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-foreground">{card.nomeProduto}</p>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-xs font-medium',
                        classeBadgeRevisao(apresentacao.badge),
                      )}
                    >
                      <IconeStatusImportacao
                        nivel={
                          visualmentePronta
                            ? 'ok'
                            : apresentacao.badge === 'unidade-invalida' ||
                                apresentacao.badge === 'aguardando-criacao' ||
                                apresentacao.badge === 'aguardando-confirmacao'
                              ? 'atencao'
                              : apresentacao.badge === 'ignorada'
                                ? 'atencao'
                                : 'bloqueio'
                        }
                        size={12}
                      />
                      {apresentacao.rotuloBadge}
                    </span>
                  </div>
                  {!expandido ? (
                    <ListaResumo
                      itens={apresentacao.resumo}
                      pendencias={apresentacao.resumoPendencias}
                      recomendacoes={apresentacao.resumoRecomendacoes}
                      compacto
                    />
                  ) : null}
                </div>
              </button>

              {expandido ? (
                <div className="mt-3 space-y-4 border-t pt-3 pl-6">
                  {/* 1. Ações necessárias — sempre primeiro */}
                  {temAcao && !visualmentePronta ? (
                    <p className="text-sm font-medium text-foreground flex items-center gap-2">
                      <IconeStatusImportacao nivel="atencao" />
                      {tituloSituacaoFichaRevisao({
                        visualmentePronta: false,
                        nAcoesObrigatorias: Math.max(nAcoes, 1),
                      })}
                    </p>
                  ) : visualmentePronta ? (
                    <p className="text-sm font-medium text-positive-surface-foreground flex items-center gap-2">
                      <IconeStatusImportacao nivel="ok" />
                      Tudo certo nesta ficha.
                    </p>
                  ) : null}

                  {apresentacao.cartoesPendencia.map((cartao) => {
                    const chaveUnd = cartao.unidadeBruta
                      ? chaveUnidadeBruta(cartao.unidadeBruta)
                      : '';
                    const aplicarTodos =
                      aplicarTodosPorUnidade[`${card.id}::${chaveUnd}`] ?? true;

                    return (
                      <BlocoAcaoNecessariaFicha key={cartao.id} cartao={cartao}>
                        <ContextoLinha cartao={cartao} />

                        {cartao.tipo === 'unidade' && cartao.unidadeBruta != null ? (
                          <div className="space-y-2 max-w-xs pt-1">
                            <p className="text-xs font-medium text-foreground">
                              Escolher unidade
                            </p>
                            <Select
                              onValueChange={(v) =>
                                definirUnidade(
                                  card,
                                  cartao.unidadeBruta!,
                                  v as UnidadeCompra,
                                  aplicarTodos,
                                )
                              }
                            >
                              <SelectTrigger className="h-9 text-sm">
                                <SelectValue placeholder="g · kg · ml · L · un" />
                              </SelectTrigger>
                              <SelectContent>
                                {UNIDADES_OPCOES.map((u) => (
                                  <SelectItem key={u} value={u}>
                                    {getUnidadeAbreviada(u)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                              <Checkbox
                                checked={aplicarTodos}
                                onCheckedChange={(v) =>
                                  setAplicarTodosPorUnidade((s) => ({
                                    ...s,
                                    [`${card.id}::${chaveUnd}`]: v === true,
                                  }))
                                }
                              />
                              Aplicar para todos os casos iguais
                            </label>
                          </div>
                        ) : null}

                        {cartao.tipo === 'quantidade' ? (
                          <p className="text-xs text-muted-foreground pt-1">
                            Não conseguimos identificar a quantidade utilizada nesta receita.
                            Confira o valor abaixo antes de continuar.
                          </p>
                        ) : null}
                      </BlocoAcaoNecessariaFicha>
                    );
                  })}

                  {/* Demais ações (sem cartão dedicado) — ainda acima da transparência */}
                  {apresentacao.resumoPendencias.length > 0 &&
                  apresentacao.cartoesPendencia.length === 0 ? (
                    <div className="rounded-lg border-2 border-attention-surface-foreground/45 bg-attention-surface/20 px-4 py-3 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-attention-surface-foreground">
                        Ação necessária
                      </p>
                      <ListaResumo
                        pendencias={apresentacao.resumoPendencias}
                        recomendacoes={[]}
                      />
                    </div>
                  ) : null}

                  {/* 2–6. Transparência: o que será importado, depois, valores */}
                  <TransparenciaInterpretacaoFicha
                    card={card}
                    onConfirmarRendimento={(valor) => {
                      atualizarCard(card.id, { rendimentoConfirmado: valor });
                    }}
                  />

                  {/* Detalhes auxiliares */}
                  <section className="rounded-lg border bg-background/50 px-3 py-3 space-y-3">
                    {apresentacao.resumoRecomendacoes.length > 0 ? (
                      <ListaResumo
                        pendencias={[]}
                        recomendacoes={apresentacao.resumoRecomendacoes}
                      />
                    ) : null}
                    {apresentacao.ingredientesOk.length > 0 ? (
                      <details className="text-sm">
                        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                          Conferir ingredientes da receita ({apresentacao.ingredientesOk.length})
                        </summary>
                        <ul className="mt-2 space-y-1.5 pl-1 text-xs">
                          {apresentacao.ingredientesOk.map((ing) => (
                            <li key={ing.indice} className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-x-2">
                                {ing.status === 'pronto' ? (
                                  <span className="inline-flex items-center gap-1 text-positive-surface-foreground">
                                    <IconeStatusImportacao nivel="ok" size={12} />
                                    {ing.nome}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-attention-surface-foreground">
                                    <IconeStatusImportacao nivel="atencao" size={12} />
                                    {ing.nome}
                                  </span>
                                )}
                                <span className="tabular-nums text-muted-foreground">
                                  {ing.quantidade} {ing.unidade}
                                </span>
                              </div>
                              {ing.status === 'identificado-incompleto' ? (
                                <p className="pl-5 text-[11px] text-muted-foreground">
                                  {(() => {
                                    const linha = card.linhas.find((l) => l.indice === ing.indice);
                                    const id = linha?.insumoSelecionadoId;
                                    const cad = id ? insumosCompraPorId?.get(id) : undefined;
                                    if (!cad) {
                                      return 'Falta vincular ao catálogo e informar dados de compra.';
                                    }
                                    const faltas: string[] = [];
                                    if (!(cad.custo_embalagem > 0)) faltas.push('preço');
                                    if (!(cad.quantidade_embalagem > 0)) {
                                      faltas.push('quantidade/unidade de compra');
                                    }
                                    return faltas.length
                                      ? `${ing.nome} — falta ${faltas.join(' e ')}`
                                      : 'Falta informar dados de compra.';
                                  })()}
                                </p>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </section>

                  {/* Produto / insumos — só se ainda precisa de decisão */}
                  {!card.produtoEncontrado ? (
                    <div className="rounded-lg border px-3 py-3 space-y-2 bg-background/60">
                      <p className="text-sm font-medium text-foreground flex items-center gap-2">
                        <IconeStatusImportacao
                          nivel={apresentacao.precisaConfirmarProduto ? 'atencao' : 'ok'}
                        />
                        {apresentacao.precisaConfirmarProduto
                          ? `Produto semelhante: "${apresentacao.produtoSemelhanteNome}"`
                          : 'Produto será criado automaticamente'}
                      </p>
                      <RadioGroup
                        className="gap-1.5"
                        value={
                          card.decisaoProdutoAusente ??
                          (card.produtoSemelhante ? '' : 'criar')
                        }
                        onValueChange={(v) => {
                          const decisao = v as DecisaoProdutoAusente;
                          atualizarCard(card.id, {
                            decisaoProdutoAusente: decisao,
                            produtoSelecionadoId:
                              decisao === 'selecionar'
                                ? (card.produtoSelecionadoId ?? card.produtoSemelhante?.id)
                                : undefined,
                          });
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="criar" id={`prod-criar-${card.id}`} />
                          <Label htmlFor={`prod-criar-${card.id}`} className="text-xs font-normal">
                            Criar novo produto
                          </Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="selecionar" id={`prod-sel-${card.id}`} />
                          <Label htmlFor={`prod-sel-${card.id}`} className="text-xs font-normal">
                            Utilizar produto existente
                          </Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="ignorar" id={`prod-ign-${card.id}`} />
                          <Label htmlFor={`prod-ign-${card.id}`} className="text-xs font-normal">
                            Ignorar ficha
                          </Label>
                        </div>
                      </RadioGroup>
                      {card.decisaoProdutoAusente === 'selecionar' ? (
                        <Select
                          value={card.produtoSelecionadoId}
                          onValueChange={(v) =>
                            atualizarCard(card.id, { produtoSelecionadoId: v })
                          }
                        >
                          <SelectTrigger className="h-8 text-xs max-w-xs">
                            <SelectValue placeholder="Escolha o produto" />
                          </SelectTrigger>
                          <SelectContent>
                            {produtosExistentes.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.nome}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : null}
                    </div>
                  ) : null}

                  {apresentacao.insumosParaCriar.length > 0 ? (
                    <div className="space-y-2">
                      {apresentacao.insumosParaCriar.map((nome) => {
                        const chave = normalizarTexto(nome);
                        const linhaRef =
                          card.linhas.find(
                            (l) =>
                              l.insumoAusenteNome &&
                              normalizarTexto(l.insumoAusenteNome) === chave,
                          ) ??
                          card.linhas.find(
                            (l) =>
                              l.registro && normalizarTexto(l.registro.nomeInsumo) === chave,
                          );
                        const ehEmbalagem = linhaRef?.registro?.papelItem === 'embalagem';
                        const qtdUtilizada = linhaRef?.registro?.quantidade;
                        const undUtilizada = linhaRef?.registro?.unidade
                          ? getUnidadeAbreviada(linhaRef.registro.unidade)
                          : '';
                        const decisao = card.decisoesInsumos[chave]?.decisao ?? 'criar';
                        return (
                          <div
                            key={`${card.id}-ins-${chave}`}
                            className="rounded-md border bg-background/60 px-3 py-2 space-y-2"
                          >
                            <div>
                              <p className="text-xs text-attention-surface-foreground flex items-center gap-1.5 mb-1">
                                <IconeStatusImportacao nivel="atencao" size={12} />
                                {ehEmbalagem
                                  ? 'Embalagem não cadastrada'
                                  : 'Ingrediente não encontrado'}
                              </p>
                              <p className="text-sm font-medium text-foreground">{nome}</p>
                              {qtdUtilizada != null && qtdUtilizada > 0 ? (
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  Utilizado nesta receita:{' '}
                                  <span className="font-medium text-foreground tabular-nums">
                                    {new Intl.NumberFormat('pt-BR', {
                                      maximumFractionDigits: 4,
                                    }).format(qtdUtilizada)}{' '}
                                    {undUtilizada}
                                  </span>
                                </p>
                              ) : null}
                            </div>
                            <RadioGroup
                              className="gap-1"
                              value={decisao}
                              onValueChange={(v) => {
                                const nova = v as DecisaoInsumoAusente;
                                atualizarCard(card.id, {
                                  decisoesInsumos: {
                                    ...card.decisoesInsumos,
                                    [chave]: {
                                      ...card.decisoesInsumos[chave],
                                      decisao: nova,
                                    },
                                  },
                                });
                              }}
                            >
                              <div className="flex items-center gap-2">
                                <RadioGroupItem
                                  value="selecionar"
                                  id={`ins-s-${card.id}-${chave}`}
                                />
                                <Label
                                  htmlFor={`ins-s-${card.id}-${chave}`}
                                  className="text-xs font-normal"
                                >
                                  {ehEmbalagem
                                    ? 'Vincular a embalagem existente'
                                    : 'Vincular a ingrediente existente'}
                                </Label>
                              </div>
                              <div className="flex items-center gap-2">
                                <RadioGroupItem value="criar" id={`ins-c-${card.id}-${chave}`} />
                                <Label
                                  htmlFor={`ins-c-${card.id}-${chave}`}
                                  className="text-xs font-normal"
                                >
                                  {ehEmbalagem
                                    ? 'Cadastrar nova embalagem'
                                    : 'Criar novo ingrediente'}
                                </Label>
                              </div>
                              <div className="flex items-center gap-2">
                                <RadioGroupItem
                                  value="ignorar"
                                  id={`ins-i-${card.id}-${chave}`}
                                />
                                <Label
                                  htmlFor={`ins-i-${card.id}-${chave}`}
                                  className="text-xs font-normal"
                                >
                                  Ignorar por enquanto
                                </Label>
                              </div>
                            </RadioGroup>
                            {decisao === 'selecionar' ? (
                              <Select
                                value={card.decisoesInsumos[chave]?.insumoSelecionadoId}
                                onValueChange={(v) => {
                                  atualizarCard(card.id, {
                                    decisoesInsumos: {
                                      ...card.decisoesInsumos,
                                      [chave]: { decisao: 'selecionar', insumoSelecionadoId: v },
                                    },
                                  });
                                }}
                              >
                                <SelectTrigger className="h-8 text-xs max-w-xs">
                                  <SelectValue
                                    placeholder={
                                      ehEmbalagem
                                        ? 'Escolha a embalagem'
                                        : 'Escolha o ingrediente'
                                    }
                                  />
                                </SelectTrigger>
                                <SelectContent>
                                  {insumosExistentes.map((i) => (
                                    <SelectItem key={i.id} value={i.id}>
                                      {i.nome}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : null}
                            {decisao === 'criar' ? (
                              <Button
                                type="button"
                                size="sm"
                                className="h-8 text-xs"
                                disabled={ocupado}
                                onClick={() => abrirModalCriarInsumo(card, nome)}
                              >
                                {ehEmbalagem
                                  ? 'Cadastrar embalagem'
                                  : 'Cadastrar ingrediente'}
                              </Button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}

                  {visualmentePronta ? (
                    <p className="text-sm font-medium text-positive-surface-foreground flex items-center gap-2">
                      <CheckCircle2 size={16} />
                      Pronta para importar
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 justify-between">
        <Button type="button" variant="ghost" onClick={onVoltar} disabled={ocupado}>
          Voltar
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={!podePreparar || ocupado}
            onClick={onPrepararImportacao}
          >
            {preparando ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Preparando…
              </>
            ) : (
              'Preparar importação'
            )}
          </Button>
          <Button
            type="button"
            disabled={contagem.prontas === 0 || ocupado}
            onClick={onImportarProntas}
          >
            Importar {contagem.prontas > 0 ? `(${contagem.prontas})` : ''}
          </Button>
        </div>
      </div>

      <AlertDialog
        open={acaoLotePendente != null}
        onOpenChange={(o) => !o && !executandoAcao && setAcaoLotePendente(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar ação em lote</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>{acaoLotePendente ? descreverAcaoLoteFichas(cards, acaoLotePendente) : ''}</p>
                {acaoLotePendente ? (
                  (() => {
                    const afetados = listarItensAfetadosAcaoLote(cards, acaoLotePendente);
                    const temLista =
                      afetados.produtos.length > 0 || afetados.insumosVinculo.length > 0;
                    if (!temLista) return null;
                    return (
                      <details className="rounded-md border bg-muted/20 px-3 py-2">
                        <summary className="cursor-pointer text-foreground font-medium">
                          Ver itens afetados (
                          {afetados.produtos.length + afetados.insumosVinculo.length})
                        </summary>
                        <div className="mt-2 space-y-2 text-xs">
                          {afetados.produtos.length > 0 ? (
                            <div>
                              <p className="font-medium text-foreground mb-1">Produtos a criar</p>
                              <ul className="list-disc pl-4 space-y-0.5">
                                {afetados.produtos.map((n) => (
                                  <li key={`p-${n}`}>{n}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                          {afetados.insumosVinculo.length > 0 ? (
                            <div>
                              <p className="font-medium text-foreground mb-1">
                                {acaoLotePendente.tipo === 'ignorar-todos-insumos-ausentes'
                                  ? 'Itens a ignorar'
                                  : 'Itens a vincular / tratar'}
                              </p>
                              <ul className="list-disc pl-4 space-y-0.5">
                                {afetados.insumosVinculo.map((n) => (
                                  <li key={`i-${n}`}>{n}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                      </details>
                    );
                  })()
                ) : null}
                {acaoLotePendente?.tipo === 'criar-todos-insumos' ? (
                  <p className="text-foreground">
                    Só vinculamos itens já reconhecidos no cadastro. Novos continuam pendentes
                    para você informar os dados de compra.
                  </p>
                ) : acaoLotePendente &&
                  acaoLotePendente.tipo !== 'ignorar-todos-insumos-ausentes' ? (
                  <p className="text-foreground">
                    Ao confirmar, os cadastros serão criados/atualizados no banco imediatamente.
                  </p>
                ) : null}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={executandoAcao}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={executandoAcao}
              onClick={(e) => {
                e.preventDefault();
                void confirmarAcaoLote();
              }}
            >
              {executandoAcao ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Executando…
                </>
              ) : (
                'Confirmar'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ModalCadastroInsumo
        aberto={modalInsumo != null}
        onAbertoChange={(aberto) => {
          if (!aberto) setModalInsumo(null);
        }}
        nomeInicial={modalInsumo?.nome ?? ''}
        categoria={modalInsumo?.categoria ?? 'ingrediente'}
        titulo={
          modalInsumo?.categoria === 'embalagem' ? 'Nova embalagem' : 'Novo Ingrediente'
        }
        contextoReceita={
          modalInsumo
            ? {
                nomeIngrediente: modalInsumo.nome,
                quantidadeUtilizada: modalInsumo.quantidadeUtilizada,
                unidadeUtilizada: modalInsumo.unidadeUtilizada,
              }
            : null
        }
        salvando={salvandoInsumo}
        onSalvar={async (payload) => {
          if (!modalInsumo) return;
          setSalvandoInsumo(true);
          try {
            const criado = await onCriarInsumo(payload);
            vincularInsumoCriado(modalInsumo.cardId, modalInsumo.nome, criado);
            toast.success(
              modalInsumo.categoria === 'embalagem'
                ? `Embalagem "${criado.nome}" cadastrada e vinculada à receita.`
                : `Ingrediente "${criado.nome}" cadastrado e vinculado à receita.`,
            );
            setModalInsumo(null);
          } catch (err) {
            toast.error(
              err instanceof Error
                ? err.message
                : modalInsumo.categoria === 'embalagem'
                  ? 'Não foi possível cadastrar a embalagem.'
                  : 'Não foi possível cadastrar o ingrediente.',
            );
          } finally {
            setSalvandoInsumo(false);
          }
        }}
      />
    </div>
  );
}
