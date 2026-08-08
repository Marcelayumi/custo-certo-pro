import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type { InsumoInput } from '@/hooks/useInsumos';
import { AssistenteImportacao } from '@/components/importacao/AssistenteImportacao';
import { IndicadorEtapasImportacao } from '@/components/importacao/IndicadorEtapasImportacao';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import {
  baixarPlanilhaModeloInsumos,
  baixarRelatorioErrosImportacao,
  construirPreVisualizacaoInsumos,
  executarImportacaoInsumos,
  lerPlanilhaArquivo,
  sugerirMapeamentoColunas,
  validarArquivoImportacao,
  type DecisaoDuplicado,
  type EtapaImportacao,
  type InsumoExistenteParaImportacao,
  type LinhaPreVisualizacao,
  type MapeamentoColunas,
  type PlanilhaLida,
  type ResumoImportacao,
  type StatusLinhaImportacao,
} from '@/lib/importacao';
import {
  DEFINICAO_IMPORTACAO_INSUMOS,
  type RegistroInsumoImportacao,
} from '@/lib/importacao/tipos/insumos';
import { formatarCustoUnitario, formatarMoeda, getUnidadeAbreviada } from '@/lib/formatters';

type ImportacaoInteligenteWizardProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  existentes: InsumoExistenteParaImportacao[];
  onCriar: (input: InsumoInput) => Promise<unknown>;
  onAtualizar: (input: InsumoInput & { id: string; version?: number | null }) => Promise<unknown>;
  onConcluido?: () => void;
};

const SEM_MAPEAMENTO = '__nenhum__';

function rotuloStatus(
  status: StatusLinhaImportacao,
  decisao?: DecisaoDuplicado,
): string {
  switch (status) {
    case 'ok':
      return 'Pronto para importar';
    case 'campo-faltando':
      return 'Campo faltando';
    case 'valor-invalido':
      return 'Valor inválido';
    case 'unidade-desconhecida':
      return 'Unidade desconhecida';
    case 'duplicado':
      if (decisao === 'atualizar') return 'Será atualizado';
      if (decisao === 'criar-novo') return 'Será criado como novo';
      return 'Será ignorado';
    case 'vazia':
      return 'Vazia';
    default:
      return status;
  }
}

function classeStatus(status: StatusLinhaImportacao): string {
  switch (status) {
    case 'ok':
      return 'text-positive-surface-foreground';
    case 'duplicado':
      return 'text-attention-surface-foreground';
    default:
      return 'text-critical-surface-foreground';
  }
}

function rotuloUnidadeQuantidade(unidade: string, quantidade: number): string {
  const formatado = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 }).format(
    quantidade,
  );
  if (unidade === 'unidade') {
    return `${formatado} ${quantidade === 1 ? 'unidade' : 'unidades'}`;
  }
  return `${formatado} ${getUnidadeAbreviada(unidade)}`;
}

function mensagemResumoFinal(resumo: ResumoImportacao): string {
  const partes: string[] = [];
  if (resumo.importados > 0) {
    partes.push(
      resumo.importados === 1
        ? 'Foi importado 1 novo item.'
        : `Foram importados ${resumo.importados} novos itens.`,
    );
  }
  if (resumo.atualizados > 0) {
    partes.push(
      resumo.atualizados === 1
        ? '1 item existente foi atualizado.'
        : `${resumo.atualizados} itens existentes foram atualizados.`,
    );
  }
  if (partes.length === 0) {
    return 'Nenhum item novo foi cadastrado nesta importação.';
  }
  return `${partes.join(' ')} Eles já estão disponíveis para utilização nas Fichas Técnicas e na Precificação.`;
}

const estadoInicial = () => ({
  etapa: 'arquivo' as EtapaImportacao,
  planilha: null as PlanilhaLida | null,
  mapeamento: {} as MapeamentoColunas,
  mensagemMapeamento: '',
  linhas: [] as LinhaPreVisualizacao<RegistroInsumoImportacao>[],
  progresso: 0,
  resumo: null as ResumoImportacao | null,
  erroArquivo: null as string | null,
  importando: false,
});

export function ImportacaoInteligenteWizard({
  aberto,
  onAbertoChange,
  existentes,
  onCriar,
  onAtualizar,
  onConcluido,
}: ImportacaoInteligenteWizardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState(estadoInicial);
  const {
    etapa,
    planilha,
    mapeamento,
    mensagemMapeamento,
    linhas,
    progresso,
    resumo,
    erroArquivo,
    importando,
  } = estado;

  const resetar = useCallback(() => {
    setEstado(estadoInicial());
    if (inputRef.current) inputRef.current.value = '';
  }, []);

  const fechar = useCallback(() => {
    if (importando) return;
    onAbertoChange(false);
    window.setTimeout(resetar, 200);
  }, [importando, onAbertoChange, resetar]);

  const importarOutraPlanilha = useCallback(() => {
    resetar();
  }, [resetar]);

  const duplicadosCount = useMemo(
    () => linhas.filter((l) => l.status === 'duplicado').length,
    [linhas],
  );

  const validosCount = useMemo(
    () =>
      linhas.filter(
        (l) =>
          l.status === 'ok' ||
          (l.status === 'duplicado' &&
            (l.decisaoDuplicado === 'atualizar' || l.decisaoDuplicado === 'criar-novo')),
      ).length,
    [linhas],
  );

  const invalidosCount = useMemo(
    () =>
      linhas.filter(
        (l) =>
          l.status !== 'ok' &&
          l.status !== 'duplicado' &&
          l.status !== 'vazia',
      ).length,
    [linhas],
  );

  const analisePlanilha = useMemo(() => {
    const ingredientes = linhas.filter((l) => l.registro?.categoria === 'ingrediente').length;
    const embalagens = linhas.filter((l) => l.registro?.categoria === 'embalagem').length;
    const unidadesDesconhecidas = linhas.filter(
      (l) =>
        l.status === 'unidade-desconhecida' ||
        l.avisos.some((a) => a.codigo === 'unidade-desconhecida'),
    ).length;
    const precoAusente = linhas.filter((l) =>
      l.avisos.some((a) => /preço|preco/i.test(a.mensagem)),
    ).length;
    return {
      ingredientes,
      embalagens,
      duplicados: duplicadosCount,
      unidadesDesconhecidas,
      precoAusente,
    };
  }, [linhas, duplicadosCount]);

  const handleArquivo = async (arquivo: File | null) => {
    if (!arquivo) return;
    const erro = validarArquivoImportacao(arquivo);
    if (erro) {
      setEstado((s) => ({ ...s, erroArquivo: erro.mensagem }));
      return;
    }

    try {
      const lida = await lerPlanilhaArquivo(arquivo);
      const sugestao = sugerirMapeamentoColunas(lida.cabecalhos, DEFINICAO_IMPORTACAO_INSUMOS);
      setEstado((s) => ({
        ...s,
        erroArquivo: null,
        planilha: lida,
        mapeamento: sugestao.mapeamento,
        mensagemMapeamento: sugestao.mensagemAssistente,
        etapa: 'mapeamento',
      }));
    } catch (err) {
      setEstado((s) => ({
        ...s,
        erroArquivo: err instanceof Error ? err.message : 'Não foi possível ler o arquivo.',
      }));
    }
  };

  const atualizarMapeamento = (coluna: string, campoId: string | null) => {
    setEstado((s) => {
      const novo: MapeamentoColunas = { ...s.mapeamento };
      if (campoId) {
        for (const [col, campo] of Object.entries(novo)) {
          if (campo === campoId && col !== coluna) novo[col] = null;
        }
      }
      novo[coluna] = campoId;
      return { ...s, mapeamento: novo };
    });
  };

  const irParaPreVisualizacao = () => {
    if (!planilha) return;
    const preview = construirPreVisualizacaoInsumos({
      linhas: planilha.linhas,
      mapeamento,
      existentes,
    });
    setEstado((s) => ({
      ...s,
      linhas: preview,
      etapa: 'previsualizacao',
    }));
  };

  const definirDecisaoDuplicado = (indice: number, decisao: DecisaoDuplicado) => {
    setEstado((s) => ({
      ...s,
      linhas: s.linhas.map((l) =>
        l.indice === indice ? { ...l, decisaoDuplicado: decisao } : l,
      ),
    }));
  };

  const aplicarDecisaoTodosDuplicados = (decisao: DecisaoDuplicado) => {
    setEstado((s) => ({
      ...s,
      linhas: s.linhas.map((l) =>
        l.status === 'duplicado' ? { ...l, decisaoDuplicado: decisao } : l,
      ),
    }));
  };

  const executarImportacao = async () => {
    if (validosCount === 0) {
      toast.error('Não há registros válidos para importar.');
      return;
    }

    setEstado((s) => ({ ...s, etapa: 'importando', importando: true, progresso: 0 }));

    try {
      const { resumo: resultado } = await executarImportacaoInsumos({
        linhas,
        persistencia: {
          criar: onCriar,
          atualizar: onAtualizar,
        },
        onProgresso: (atual, total) => {
          setEstado((s) => ({
            ...s,
            progresso: Math.round((atual / total) * 100),
          }));
        },
      });

      setEstado((s) => ({
        ...s,
        resumo: resultado,
        etapa: 'resumo',
        importando: false,
        progresso: 100,
      }));
      onConcluido?.();
    } catch (err) {
      setEstado((s) => ({ ...s, importando: false, etapa: 'previsualizacao' }));
      toast.error(
        err instanceof Error ? err.message : 'Não foi possível concluir a importação.',
      );
    }
  };

  const camposDestino = DEFINICAO_IMPORTACAO_INSUMOS.campos;

  const indicadoresResumo = resumo
    ? [
        {
          rotulo: 'Importados',
          valor: resumo.importados,
          card: 'bg-gradient-to-br from-success/20 to-success/5 border-success/30',
          valorClasse: 'text-success',
          ponto: 'bg-success',
        },
        {
          rotulo: 'Atualizados',
          valor: resumo.atualizados,
          card: 'bg-neutral-surface border-neutral-surface-foreground/30',
          valorClasse: 'text-neutral-surface-foreground',
          ponto: 'bg-neutral-surface-foreground',
        },
        {
          rotulo: 'Ignorados',
          valor: resumo.ignorados,
          card: 'bg-attention-surface/40 border-attention-surface-foreground/30',
          valorClasse: 'text-attention-surface-foreground',
          ponto: 'bg-attention-surface-foreground',
        },
        {
          rotulo: 'Erros',
          valor: resumo.erros,
          card: 'bg-critical-surface/40 border-critical-surface-foreground/30',
          valorClasse: 'text-critical-surface-foreground',
          ponto: 'bg-critical-surface-foreground',
        },
      ]
    : [];

  return (
    <Dialog open={aberto} onOpenChange={(v) => (v ? onAbertoChange(true) : fechar())}>
      <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col gap-0 overflow-hidden bg-card p-0">
        <DialogHeader className="space-y-3 border-b px-6 pb-4 pt-6">
          <DialogTitle>Importação Inteligente</DialogTitle>
          <DialogDescription>
            Importe ingredientes e embalagens a partir de uma planilha Excel ou CSV.
          </DialogDescription>
          <IndicadorEtapasImportacao etapaAtual={etapa} />
        </DialogHeader>

        <ScrollArea className="max-h-[min(60vh,520px)] flex-1 px-6 py-4">
          {etapa === 'arquivo' ? (
            <div className="space-y-4">
              <AssistenteImportacao mensagem="Baixe o modelo ou envie sua planilha. Nós ajudamos a organizar os campos antes de salvar qualquer dado." />

              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => baixarPlanilhaModeloInsumos()}>
                  <Download size={16} className="mr-2" />
                  Baixar planilha modelo
                </Button>
              </div>

              <div
                className={cn(
                  'flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-10 text-center',
                  'bg-muted/20 hover:bg-muted/30 transition-colors',
                )}
              >
                <FileSpreadsheet className="text-muted-foreground" size={36} />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Selecione um arquivo .xlsx ou .csv
                  </p>
                  <p className="text-xs text-muted-foreground">Tamanho máximo: 5 MB</p>
                </div>
                <input
                  ref={inputRef}
                  type="file"
                  accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                  className="hidden"
                  onChange={(e) => void handleArquivo(e.target.files?.[0] ?? null)}
                />
                <Button type="button" onClick={() => inputRef.current?.click()}>
                  <Upload size={16} className="mr-2" />
                  Escolher arquivo
                </Button>
              </div>

              {erroArquivo ? (
                <div
                  className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                  role="alert"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{erroArquivo}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {etapa === 'mapeamento' && planilha ? (
            <div className="space-y-4">
              <AssistenteImportacao mensagem={mensagemMapeamento || 'Confira se os mapeamentos estão corretos.'} />
              <p className="text-sm text-muted-foreground">
                Arquivo: <span className="font-medium text-foreground">{planilha.nomeArquivo}</span>
                {' · '}
                {planilha.linhas.length}{' '}
                {planilha.linhas.length === 1 ? 'linha' : 'linhas'} com dados
              </p>

              <div className="overflow-hidden rounded-lg border">
                <div className="grid grid-cols-[1fr_auto_1fr] gap-2 border-b bg-muted/30 px-4 py-2 text-xs font-medium text-muted-foreground">
                  <span>Coluna da planilha</span>
                  <span />
                  <span>Campo do CustoCerto</span>
                </div>
                <div className="divide-y">
                  {planilha.cabecalhos.map((coluna) => (
                    <div
                      key={coluna}
                      className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3"
                    >
                      <p className="truncate text-sm font-medium text-foreground">{coluna}</p>
                      <span className="text-muted-foreground" aria-hidden>
                        →
                      </span>
                      <Select
                        value={mapeamento[coluna] ?? SEM_MAPEAMENTO}
                        onValueChange={(v) =>
                          atualizarMapeamento(coluna, v === SEM_MAPEAMENTO ? null : v)
                        }
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="Ignorar coluna" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={SEM_MAPEAMENTO}>Ignorar coluna</SelectItem>
                          {camposDestino.map((campo) => (
                            <SelectItem key={campo.id} value={campo.id}>
                              {campo.rotulo}
                              {campo.obrigatorio ? '' : ' (opcional)'}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {etapa === 'previsualizacao' ? (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/20 px-4 py-3 space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Análise da planilha</h3>
                <p className="text-xs text-muted-foreground">Identificamos:</p>
                <ul className="space-y-1 text-sm text-foreground">
                  <li>
                    • {analisePlanilha.ingredientes}{' '}
                    {analisePlanilha.ingredientes === 1 ? 'ingrediente' : 'ingredientes'}
                  </li>
                  <li>
                    • {analisePlanilha.embalagens}{' '}
                    {analisePlanilha.embalagens === 1 ? 'embalagem' : 'embalagens'}
                  </li>
                  {analisePlanilha.duplicados > 0 ? (
                    <li>
                      • {analisePlanilha.duplicados}{' '}
                      {analisePlanilha.duplicados === 1
                        ? 'registro duplicado'
                        : 'registros duplicados'}
                    </li>
                  ) : null}
                  {analisePlanilha.unidadesDesconhecidas > 0 ? (
                    <li>
                      • {analisePlanilha.unidadesDesconhecidas}{' '}
                      {analisePlanilha.unidadesDesconhecidas === 1
                        ? 'unidade desconhecida'
                        : 'unidades desconhecidas'}
                    </li>
                  ) : null}
                  {analisePlanilha.precoAusente > 0 ? (
                    <li>
                      • {analisePlanilha.precoAusente}{' '}
                      {analisePlanilha.precoAusente === 1
                        ? 'preço ausente ou inválido'
                        : 'preços ausentes ou inválidos'}
                    </li>
                  ) : null}
                </ul>
                <p className="pt-1 text-xs text-muted-foreground">
                  Revise as informações abaixo antes de concluir.
                </p>
              </div>

              <AssistenteImportacao
                mensagem={
                  duplicadosCount > 0
                    ? `Encontramos ${duplicadosCount} registro${duplicadosCount === 1 ? '' : 's'} já cadastrado${duplicadosCount === 1 ? '' : 's'}. Escolha o que fazer com cada um antes de concluir.`
                    : 'Revise os registros antes de importar. Nada foi salvo ainda.'
                }
                semantico={duplicadosCount > 0 || invalidosCount > 0 ? 'attention' : 'positive'}
              />

              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span>
                  <strong className="text-positive-surface-foreground">{validosCount}</strong> prontos
                </span>
                <span>
                  <strong className="text-attention-surface-foreground">{duplicadosCount}</strong>{' '}
                  já cadastrados
                </span>
                <span>
                  <strong className="text-critical-surface-foreground">{invalidosCount}</strong> com
                  problema
                </span>
              </div>

              {duplicadosCount > 0 ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 p-3">
                  <p className="text-sm text-muted-foreground">Aplicar a todos os já cadastrados:</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => aplicarDecisaoTodosDuplicados('atualizar')}
                  >
                    Atualizar existentes
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => aplicarDecisaoTodosDuplicados('ignorar')}
                  >
                    Ignorar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => aplicarDecisaoTodosDuplicados('criar-novo')}
                  >
                    Criar novos
                  </Button>
                </div>
              ) : null}

              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b bg-muted/30 text-left text-xs text-muted-foreground">
                      <th className="px-3 py-2 font-medium">Nome</th>
                      <th className="px-3 py-2 font-medium">Detalhes</th>
                      <th className="px-3 py-2 font-medium">Categoria</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {linhas.map((linha) => {
                      const registro = linha.registro;
                      const custoUnitario =
                        registro && registro.quantidade > 0
                          ? registro.preco / registro.quantidade
                          : null;
                      const ehEmbalagem = registro?.categoria === 'embalagem';

                      return (
                        <tr key={linha.indice} className="border-b last:border-0 align-top">
                          <td className="px-3 py-2">
                            <p className="font-medium text-foreground">
                              {registro?.nome ?? '—'}
                            </p>
                            {linha.status === 'duplicado' ? (
                              <p className="mt-0.5 text-xs text-attention-surface-foreground">
                                Já existe cadastrado
                                {linha.duplicadoNomeExistente
                                  ? ` (“${linha.duplicadoNomeExistente}”)`
                                  : ''}
                              </p>
                            ) : null}
                            {linha.avisos[0] && linha.status !== 'duplicado' ? (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {linha.avisos[0].mensagem}
                              </p>
                            ) : null}
                            {linha.status === 'duplicado' ? (
                              <RadioGroup
                                className="mt-2 gap-1.5"
                                value={linha.decisaoDuplicado ?? 'ignorar'}
                                onValueChange={(v) =>
                                  definirDecisaoDuplicado(linha.indice, v as DecisaoDuplicado)
                                }
                              >
                                {(
                                  [
                                    ['atualizar', 'Atualizar existente'],
                                    ['ignorar', 'Ignorar'],
                                    ['criar-novo', 'Criar novo'],
                                  ] as const
                                ).map(([valor, rotulo]) => (
                                  <div key={valor} className="flex items-center gap-2">
                                    <RadioGroupItem
                                      value={valor}
                                      id={`dup-${linha.indice}-${valor}`}
                                    />
                                    <Label
                                      htmlFor={`dup-${linha.indice}-${valor}`}
                                      className="text-xs font-normal"
                                    >
                                      {rotulo}
                                    </Label>
                                  </div>
                                ))}
                              </RadioGroup>
                            ) : null}
                          </td>
                          <td className="px-3 py-2">
                            {registro ? (
                              <div className="space-y-1.5 text-xs">
                                <div>
                                  <p className="text-muted-foreground">
                                    {ehEmbalagem
                                      ? 'Quantidade da embalagem'
                                      : 'Quantidade'}
                                  </p>
                                  <p className="font-medium text-foreground">
                                    {rotuloUnidadeQuantidade(
                                      registro.unidade,
                                      registro.quantidade,
                                    )}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-muted-foreground">Preço da embalagem</p>
                                  <p className="font-medium text-foreground tabular-nums">
                                    {formatarMoeda(registro.preco)}
                                  </p>
                                </div>
                                {custoUnitario != null ? (
                                  <div>
                                    <p className="text-muted-foreground">
                                      {ehEmbalagem
                                        ? 'Custo por unidade'
                                        : `Custo por ${getUnidadeAbreviada(registro.unidade)}`}
                                    </p>
                                    <p className="font-medium text-foreground tabular-nums">
                                      {formatarCustoUnitario(custoUnitario)}
                                    </p>
                                  </div>
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2 capitalize">
                            {registro?.categoria ?? '—'}
                          </td>
                          <td
                            className={cn(
                              'px-3 py-2 text-xs font-medium',
                              classeStatus(linha.status),
                            )}
                          >
                            {linha.status === 'ok' ? '✓ ' : '⚠ '}
                            {rotuloStatus(linha.status, linha.decisaoDuplicado)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {linhas.length === 0 ? (
                  <p className="p-6 text-center text-sm text-muted-foreground">
                    Nenhum registro encontrado na planilha.
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {etapa === 'importando' ? (
            <div className="space-y-4 py-8 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium text-foreground">Importando seus registros…</p>
              <div className="mx-auto max-w-sm space-y-2">
                <Progress value={progresso} className="h-2" />
                <p className="text-xs text-muted-foreground">{progresso}%</p>
              </div>
            </div>
          ) : null}

          {etapa === 'resumo' && resumo ? (
            <div className="space-y-4">
              <AssistenteImportacao
                semantico="positive"
                mensagem="Importação concluída com sucesso!"
              />

              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 text-positive-surface-foreground" size={22} />
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-foreground">
                      Importação concluída com sucesso!
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {mensagemResumoFinal(resumo)}
                    </p>
                  </div>
                </div>

                {planilha?.nomeArquivo ? (
                  <p className="text-sm text-muted-foreground">
                    Arquivo importado:{' '}
                    <span className="font-medium text-foreground">{planilha.nomeArquivo}</span>
                  </p>
                ) : null}

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {indicadoresResumo.map((item) => (
                    <Card key={item.rotulo} className={cn(item.card)}>
                      <CardContent className="pt-4 pb-3">
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className={cn('h-2.5 w-2.5 rounded-full shrink-0', item.ponto)}
                            aria-hidden
                          />
                          <p className="text-xs text-muted-foreground">{item.rotulo}</p>
                        </div>
                        <p className={cn('text-3xl font-bold tabular-nums', item.valorClasse)}>
                          {item.valor}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {resumo.erros > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => baixarRelatorioErrosImportacao(resumo.detalhesErros)}
                >
                  <Download size={16} className="mr-2" />
                  Baixar relatório de erros
                </Button>
              ) : null}
            </div>
          ) : null}
        </ScrollArea>

        <DialogFooter className="gap-2 border-t px-6 py-4 sm:justify-between">
          <div>
            {etapa !== 'arquivo' && etapa !== 'resumo' && etapa !== 'importando' ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  setEstado((s) => ({
                    ...s,
                    etapa: s.etapa === 'previsualizacao' ? 'mapeamento' : 'arquivo',
                  }))
                }
              >
                Voltar
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {etapa !== 'importando' && etapa !== 'resumo' ? (
              <Button type="button" variant="outline" onClick={fechar}>
                Cancelar
              </Button>
            ) : null}

            {etapa === 'mapeamento' ? (
              <Button type="button" onClick={irParaPreVisualizacao}>
                Continuar
              </Button>
            ) : null}

            {etapa === 'previsualizacao' ? (
              <Button type="button" onClick={() => void executarImportacao()} disabled={validosCount === 0}>
                Importar {validosCount > 0 ? `(${validosCount})` : ''}
              </Button>
            ) : null}

            {etapa === 'resumo' ? (
              <>
                <Button type="button" variant="outline" onClick={importarOutraPlanilha}>
                  Importar outra planilha
                </Button>
                <Button type="button" onClick={fechar}>
                  Concluir
                </Button>
              </>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
