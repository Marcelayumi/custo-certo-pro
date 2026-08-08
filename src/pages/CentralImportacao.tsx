import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AssistenteImportacao } from '@/components/importacao/AssistenteImportacao';
import {
  IconeStatusImportacao,
} from '@/components/importacao/IconeStatusImportacao';
import { CorrecoesInteligentesEtapa } from '@/components/importacao/CorrecoesInteligentesEtapa';
import { IndicadorEtapasImportacao } from '@/components/importacao/IndicadorEtapasImportacao';
import { AjudaClassificacaoProduto } from '@/components/importacao/onboarding/AjudaClassificacaoProduto';
import {
  ClassificacaoCategoriaLote,
  type ItemClassificacaoCategoria,
} from '@/components/importacao/onboarding/ClassificacaoCategoriaLote';
import { ClassificacaoInteligenteProdutos } from '@/components/importacao/onboarding/ClassificacaoInteligenteProdutos';
import { ConquistasImportacao } from '@/components/importacao/onboarding/ConquistasImportacao';
import {
  MENSAGEM_INICIAL_DESCRICAO,
  MENSAGEM_INICIAL_TITULO,
  MENSAGENS_ASSISTENTE_ETAPA,
} from '@/components/importacao/onboarding/mensagensOnboardingImportacao';
import { ProximosPassosImportacao } from '@/components/importacao/onboarding/ProximosPassosImportacao';
import { ConfirmacaoEmbalagensSugeridas } from '@/components/importacao/embalagens/ConfirmacaoEmbalagensSugeridas';
import { ModalPalavrasEmbalagem } from '@/components/importacao/embalagens/ModalPalavrasEmbalagem';
import { PerguntaEmbalagensImportacao } from '@/components/importacao/embalagens/PerguntaEmbalagensImportacao';
import { OrientacaoIngredientesAntesFichas } from '@/components/importacao/OrientacaoIngredientesAntesFichas';
import { ConfirmacaoPlanilhaEntendida } from '@/components/importacao/ConfirmacaoPlanilhaEntendida';
import {
  CorrecaoCompraInsumoRevisao,
} from '@/components/importacao/CorrecaoCompraInsumoRevisao';
import {
  analisarEstruturaWorkbook,
  materializarCatalogoParaImportacaoInsumos,
  type AnaliseEstruturaWorkbook,
} from '@/lib/importacao/lote/analisarEstruturaWorkbook';
import { homologLog, homologWarn } from '@/lib/importacao/lote/homologImportLog';
import { logPipelineEtapa, logPipelineErro } from '@/lib/importacao/lote/homologPipelineAudit';
import {
  contarInsumosImportadosNasLinhas,
  deveExibirRevisaoFichasLote,
  deveMostrarResumoFinalImportacao,
  deveMostrarTransicaoInsumosParaFichas,
  estimarQuantidadeFichasNoStash,
  mensagemToastPosImportacaoInsumos,
  montarMensagemTransicaoInsumosParaFichas,
  resolverMapeamentoParaRetomadaFichas,
  type StashFichasPausadas,
} from '@/lib/importacao/orquestracaoJornadaMista';
import { AssistenteImportacaoGuiado } from '@/components/importacao/assistente/AssistenteImportacaoGuiado';
import {
  detectarPossivelAbaIngredientes,
  deveMostrarOrientacaoEscolhaFichas,
  deveSugerirImportarIngredientesPrimeiro,
  montarSugestaoOrientacaoEscolhaFichas,
  montarMapaInsumosCompra,
} from '@/lib/importacao/lote/statusIngredienteRevisao';
import type { CatalogoDetectadoFonte } from '@/lib/importacao/lote/lerFontesImportacao';
import { AssistenteTempoPreparo } from '@/components/importacao/assistente/AssistenteTempoPreparo';
import { ModalConfigCustosFixos } from '@/components/importacao/assistente/ModalConfigCustosFixos';
import { ModalConfigMaoDeObra } from '@/components/importacao/assistente/ModalConfigMaoDeObra';
import { ModalConfigProLabore } from '@/components/importacao/assistente/ModalConfigProLabore';
import { PrepareSuaPrecificacao } from '@/components/importacao/assistente/PrepareSuaPrecificacao';
import { ResumoPendenciasPrecificacao } from '@/components/importacao/assistente/ResumoPendenciasPrecificacao';
import { SecaoModeloOficialImportacao } from '@/components/importacao/assistente/SecaoModeloOficialImportacao';
import { RevisaoFichasLote } from '@/components/importacao/RevisaoFichasLote';
import { PageHeader } from '@/components/ui/PageHeader';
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
import { cn } from '@/lib/utils';
import {
  baixarRelatorioErrosImportacao,
  lerPlanilhaArquivo,
  sugerirMapeamentoColunas,
  validarArquivoImportacao,
  type DecisaoDuplicado,
  type DecisaoInsumoAusente,
  type DecisaoProdutoAusente,
  type EtapaImportacao,
  type LinhaPreVisualizacao,
  type MapeamentoColunas,
  type PlanilhaLida,
  type ResumoImportacao,
  type StatusLinhaImportacao,
} from '@/lib/importacao';
import {
  aceitarCorrecao,
  analisarCorrecoesFichas,
  analisarCorrecoesInsumos,
  aplicarCorrecoesNaPlanilha,
  aplicarCorrecoesNosItensLote,
  correcoesImpedemAvanco,
  escolherUnidadeCorrecao,
  estatisticasDasCorrecoesAceitas,
  restaurarCorrecao,
  type CorrecaoInteligente,
  type EstatisticasCorrecoesAplicadas,
} from '@/lib/importacao/correcoesInteligentes';
import {
  construirFichasLote,
  deveUsarFluxoFichasLote,
  decidirRoteamentoFontesImportacao,
  expandirFontesImportacao,
  executarAcaoLoteFichas,
  executarImportacaoFichasLote,
  prepararImportacaoFichasLote,
  sugerirMapeamentoLoteFichas,
  DEFINICAO_IMPORTACAO_FICHAS_LOTE,
  type AcaoLoteFichas,
  type FichaLoteCard,
  type ItemImportacao,
  type LinhaFichaLote,
  type ResumoFichasLote,
} from '@/lib/importacao/lote';
import type { DescarteImportacao } from '@/lib/importacao/descartesImportacao';
import { prepararImportacaoFichas } from '@/lib/importacao/prepararImportacaoFichas';
import { prepararImportacaoInsumos } from '@/lib/importacao/prepararImportacaoInsumos';
import {
  identidadeLinhaFicha,
  linhaFichaAguardandoCriacao,
  linhaFichaPodePreparar,
} from '@/lib/importacao/validarFichas';
import {
  contarPendenciasCompraInsumos,
  linhaInsumoPodeImportarAposPreparar,
  linhaInsumoPodePreparar,
  linhaPodeImportar,
} from '@/lib/importacao/validarInsumos';
import { rotuloStatusProntidaoInsumo } from '@/lib/importacao/insumos/avaliarProntidaoInsumoImportacao';
import { analisarPlanilha, obterAdapterImportacao } from '@/lib/importacao/motor';
import type { AnalisePlanilha, TipoImportacaoId } from '@/lib/importacao/motor';
import {
  isEmbalagemInsumo,
  nomeFormularioInsumo,
  useInsumos,
} from '@/hooks/useInsumos';
import { useProducts } from '@/hooks/useProducts';
import { criarPayloadApiFromForm, atualizarPayloadApiFromForm } from '@/lib/api/insumoMappers';
import { criarPayloadApi, atualizarPayloadApiFromForm as atualizarProdutoPayload } from '@/lib/api/productMappers';
import { createInsumo, updateInsumo } from '@/services/api/insumoService';
import { createProduct, updateProduct } from '@/services/api/productService';
import { fetchFichaTecnicaByProduto, saveFichaTecnicaApi } from '@/services/api/fichaTecnicaService';
import { insumosApiQueryKey } from '@/lib/insumos/queryKeys';
import { productsApiQueryKey } from '@/lib/products/queryKeys';
import { technicalSheetsApiQueryKey } from '@/lib/fichas/queryKeys';
import {
  configuracaoNegocioApiQueryKey,
  custosFixosApiQueryKey,
} from '@/lib/custos/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';
import { formatarCustoUnitario, formatarMoeda, getUnidadeAbreviada } from '@/lib/formatters';
import { normalizarTexto } from '@/lib/importacao/texto';
import type { RegistroInsumoImportacao } from '@/lib/importacao/tipos/insumos';
import type { RegistroProdutoImportacao } from '@/lib/importacao/tipos/produtos';
import type { RegistroFichaImportacao } from '@/lib/importacao/tipos/fichas';
import {
  carregarPalavrasEmbalagem,
  salvarPalavrasEmbalagem,
} from '@/lib/importacao/embalagens/preferenciaPalavrasEmbalagem';
import {
  detectarEmbalagensSugeridas,
  type CandidatoEmbalagemSugerida,
} from '@/lib/importacao/embalagens/detectarEmbalagensSugeridas';
import {
  carregarPreferenciaAssistenteImportacaoGuiado,
  marcarAssistenteImportacaoGuiadoConcluido,
} from '@/lib/importacao/assistente/preferenciaAssistenteImportacaoGuiado';
import { montarResumoPendenciasPrecificacao } from '@/lib/importacao/assistente/montarResumoPendenciasPrecificacao';
import { montarResumoAssistentePosImportacao } from '@/lib/importacao/assistente/montarResumoAssistentePosImportacao';
import {
  analisarClassificacaoInteligenteProdutos,
  escolhaParaTipoCategoria,
  montarEntradasClassificacaoInteligente,
} from '@/lib/importacao/classificacaoInteligente';
import type { SugestaoClassificacaoInteligente } from '@/lib/importacao/classificacaoInteligente';
import {
  carregarCustoNaoDeterminadoSessao,
  salvarCustoNaoDeterminadoSessao,
} from '@/lib/importacao/assistente/custoNaoDeterminadoSessao';
import {
  carregarSessaoImportacao,
  criarSessaoImportacao,
  encerrarSessaoImportacao,
  marcarClassificacaoConfirmadaNaSessao,
  montarChecklistSessaoImportacao,
  revalidarSessaoImportacao,
  salvarSessaoImportacao,
  type ChecklistSessaoViewModel,
  type SessaoImportacao,
} from '@/lib/importacao/sessao';
import {
  montarProgressoPreparacaoPrecificacao,
  type IdConfigPreparacaoPrecificacao,
} from '@/lib/importacao/assistente/montarProgressoPreparacaoPrecificacao';
import { ChecklistSessaoImportacao } from '@/components/importacao/assistente/ChecklistSessaoImportacao';
import { GruposAssistentePosImportacao } from '@/components/importacao/assistente/GruposAssistentePosImportacao';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useCustosFixos } from '@/hooks/useCustos';

const SEM_MAPEAMENTO = '__nenhum__';

function rotuloStatus(
  status: StatusLinhaImportacao,
  decisao?: DecisaoDuplicado,
  linha?: LinhaPreVisualizacao<unknown>,
): string {
  // Insumos: status alinhado à mesma avaliação do preparador (nunca "não encontrado" se for criar).
  if (linha?.registro && typeof linha.registro === 'object' && 'preco' in linha.registro && !('precoVenda' in linha.registro)) {
    return rotuloStatusProntidaoInsumo(
      linha as LinhaPreVisualizacao<RegistroInsumoImportacao>,
    );
  }
  if (linha && (status === 'produto-nao-encontrado' || status === 'insumo-nao-encontrado')) {
    if (linhaFichaAguardandoCriacao(linha as LinhaPreVisualizacao<RegistroFichaImportacao>)) {
      return 'Aguardando criação';
    }
  }
  switch (status) {
    case 'ok':
      return linha?.preparadoNaImportacao ? '✓ Pronto' : 'Pronto para importar';
    case 'campo-faltando':
      return linha?.avisos[0]?.mensagem || 'Informação incompleta';
    case 'valor-invalido':
      return linha?.avisos[0]?.mensagem || 'Dados de compra inválidos';
    case 'unidade-desconhecida':
      return linha?.avisos[0]?.mensagem || 'Unidade inválida';
    case 'duplicado':
      if (decisao === 'atualizar') return '✓ Ingrediente existente';
      if (decisao === 'criar-novo') return 'Será criado como novo';
      return 'Será ignorado';
    case 'insumo-nao-encontrado':
      return 'Ingrediente será criado';
    case 'produto-nao-encontrado':
      return 'Produto será criado';
    case 'vazia':
      return 'Vazia';
    default:
      return status;
  }
}

function classeStatus(
  status: StatusLinhaImportacao,
  linha?: LinhaPreVisualizacao<unknown>,
): string {
  const temErroPrep =
    !!linha &&
    !linha.preparadoNaImportacao &&
    linha.avisos.some((a) => a.codigo === 'valor-invalido' && a.mensagem.trim());
  if (temErroPrep) return 'text-critical-surface-foreground';
  switch (status) {
    case 'ok':
      return 'text-positive-surface-foreground';
    case 'duplicado':
    case 'insumo-nao-encontrado':
    case 'produto-nao-encontrado':
      return 'text-attention-surface-foreground';
    default:
      return 'text-critical-surface-foreground';
  }
}

function mensagemResumoFinal(resumo: ResumoImportacao): string {
  const partes: string[] = [];
  if (resumo.importados > 0) {
    partes.push(
      resumo.importados === 1
        ? 'Foi importado 1 item.'
        : `Foram importados ${resumo.importados} itens.`,
    );
  }
  if (resumo.atualizados > 0) {
    partes.push(
      resumo.atualizados === 1
        ? '1 item foi atualizado.'
        : `${resumo.atualizados} itens foram atualizados.`,
    );
  }
  if (partes.length === 0) {
    return 'Nenhum item novo foi cadastrado nesta importação.';
  }
  return `${partes.join(' ')} Agora vamos preparar sua precificação.`;
}

type EstadoCentral = {
  etapa: EtapaImportacao;
  planilha: PlanilhaLida | null;
  analise: AnalisePlanilha | null;
  tipoId: TipoImportacaoId | null;
  mapeamento: MapeamentoColunas;
  mensagemMapeamento: string;
  linhas: LinhaPreVisualizacao<unknown>[];
  progresso: number;
  resumo: ResumoImportacao | null;
  erroArquivo: string | null;
  importando: boolean;
};

const estadoInicial = (): EstadoCentral => ({
  etapa: 'arquivo',
  planilha: null,
  analise: null,
  tipoId: null,
  mapeamento: {},
  mensagemMapeamento: '',
  linhas: [],
  progresso: 0,
  resumo: null,
  erroArquivo: null,
  importando: false,
});

export default function CentralImportacao() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const { insumos, refetch: refetchInsumos } = useInsumos();
  const { produtos, refetch: refetchProdutos } = useProducts();
  const {
    salarioProducao,
    proLabore,
    diasProducaoMes,
    horasProducaoDia,
  } = useConfiguracoesNegocio();
  const { custosFixos, totalCustosFixos } = useCustosFixos();
  const [estado, setEstado] = useState<EstadoCentral>(estadoInicial);
  const [modoLoteFichas, setModoLoteFichas] = useState(false);
  const [itensLote, setItensLote] = useState<ItemImportacao[]>([]);
  const [cardsFicha, setCardsFicha] = useState<FichaLoteCard[]>([]);
  const [linhasOrfasFicha, setLinhasOrfasFicha] = useState<LinhaFichaLote[]>([]);
  const [descartesFicha, setDescartesFicha] = useState<DescarteImportacao[]>([]);
  const [resumoLote, setResumoLote] = useState<ResumoFichasLote | null>(null);
  const [cabecalhosLote, setCabecalhosLote] = useState<string[]>([]);
  const [mensagemAnaliseLote, setMensagemAnaliseLote] = useState('');
  const [preparando, setPreparando] = useState(false);
  const [correcoes, setCorrecoes] = useState<CorrecaoInteligente[]>([]);
  const [statsCorrecoes, setStatsCorrecoes] = useState<EstatisticasCorrecoesAplicadas | null>(
    null,
  );
  const [rascunhoCategorias, setRascunhoCategorias] = useState<ItemClassificacaoCategoria[]>([]);
  const [rascunhoClassificacaoInteligente, setRascunhoClassificacaoInteligente] = useState<
    SugestaoClassificacaoInteligente[]
  >([]);
  const [ocultarClassificacao, setOcultarClassificacao] = useState(false);
  const [ocultarClassificacaoInteligente, setOcultarClassificacaoInteligente] = useState(false);
  const [salvandoClassificacaoInteligente, setSalvandoClassificacaoInteligente] = useState(false);
  const [sessaoImportacao, setSessaoImportacao] = useState<SessaoImportacao | null>(null);
  const sessaoCriadaParaResumoRef = useRef<string | null>(null);
  const [faseEmbalagem, setFaseEmbalagem] = useState<'idle' | 'pergunta'>('idle');
  const [modalPalavrasEmbalagemAberto, setModalPalavrasEmbalagemAberto] = useState(false);
  const [confirmacaoEmbalagemAberta, setConfirmacaoEmbalagemAberta] = useState(false);
  const [candidatosEmbalagem, setCandidatosEmbalagem] = useState<CandidatoEmbalagemSugerida[]>(
    [],
  );
  const [sessaoEmbalagens, setSessaoEmbalagens] = useState<{
    ativa: boolean;
    palavras: string[];
  }>({ ativa: false, palavras: [] });
  const [pendingUpload, setPendingUpload] = useState<
    | { kind: 'lote'; itens: ItemImportacao[] }
    | { kind: 'unitario'; planilha: PlanilhaLida; analise: AnalisePlanilha }
    | null
  >(null);
  const [faseGuia, setFaseGuia] = useState<'intro' | 'idle'>(() =>
    carregarPreferenciaAssistenteImportacaoGuiado(tenantId).concluido ? 'idle' : 'intro',
  );
  const [assistenteTempoAberto, setAssistenteTempoAberto] = useState(false);
  const [modalConfigPrecificacao, setModalConfigPrecificacao] =
    useState<IdConfigPreparacaoPrecificacao | null>(null);
  const [adiadosConfigPreparacao, setAdiadosConfigPreparacao] = useState<
    IdConfigPreparacaoPrecificacao[]
  >([]);
  const [fasePlanilhaMista, setFasePlanilhaMista] = useState<
    'idle' | 'confirmacao' | 'ambiguo'
  >('idle');
  const [analiseWorkbookMisto, setAnaliseWorkbookMisto] =
    useState<AnaliseEstruturaWorkbook | null>(null);
  const [catalogosDetectados, setCatalogosDetectados] = useState<CatalogoDetectadoFonte[]>([]);
  const [faseOrientacaoFichas, setFaseOrientacaoFichas] = useState<
    'idle' | 'sugerir' | 'dispensada'
  >('idle');
  /** Sugestão usada na orientação ao escolher fichas (antes dos cards existirem). */
  const [sugestaoOrientacaoEscolha, setSugestaoOrientacaoEscolha] = useState<ReturnType<
    typeof montarSugestaoOrientacaoEscolhaFichas
  > | null>(null);
  const [stashFichasPausadas, setStashFichasPausadas] =
    useState<StashFichasPausadas | null>(null);
  const palavrasEmbalagemSalvas = useMemo(
    () => carregarPalavrasEmbalagem(tenantId),
    [tenantId, faseEmbalagem, modalPalavrasEmbalagemAberto],
  );
  const {
    etapa,
    planilha,
    analise,
    tipoId,
    mapeamento,
    mensagemMapeamento,
    linhas,
    progresso,
    resumo,
    erroArquivo,
    importando,
  } = estado;

  // Homologação: rastreia decisão de finalizar vs transição no resumo de insumos
  useEffect(() => {
    if (etapa !== 'resumo' || !resumo || modoLoteFichas) return;
    const mostraTransicao = deveMostrarTransicaoInsumosParaFichas(stashFichasPausadas);
    const mostraFinal = deveMostrarResumoFinalImportacao(stashFichasPausadas);
    homologLog('7. UI resumo (render decision)', {
      tipoId,
      modoLoteFichas,
      stashNull: stashFichasPausadas == null,
      qtdStash: stashFichasPausadas?.itensLote.length ?? 0,
      nomesStash: stashFichasPausadas?.itensLote.map((i) => i.nomeAba) ?? [],
      mostraTransicaoParaFichas: mostraTransicao,
      mostraResumoFinal: mostraFinal,
      finalizandoPorque: mostraFinal
        ? stashFichasPausadas == null
          ? 'stashFichasPausadas == null'
          : 'stash.itensLote.length == 0 → deveMostrarResumoFinalImportacao'
        : null,
    });
  }, [etapa, resumo, modoLoteFichas, stashFichasPausadas, tipoId]);

  const resumoPendenciasPrecificacao = useMemo(() => {
    const insumosSemCusto = insumos.filter(
      (i) => !(i.custo_embalagem > 0 && i.quantidade_embalagem > 0),
    ).length;
    return montarResumoPendenciasPrecificacao({
      produtos,
      produtosCriadosNaSessao: resumoLote?.produtosCriados ?? resumo?.importados,
      insumosSemCusto,
    });
  }, [produtos, insumos, resumoLote?.produtosCriados, resumo?.importados]);

  const resumoAssistentePosImportacao = useMemo(
    () =>
      montarResumoAssistentePosImportacao({
        cards: cardsFicha,
        mapeamento,
        detalhesErros: resumoLote?.detalhesErros,
      }),
    [cardsFicha, mapeamento, resumoLote?.detalhesErros],
  );

  useEffect(() => {
    const itens = resumoAssistentePosImportacao.pendencias
      .filter((p) => p.id.startsWith('unidade-incompativel:'))
      .map((p) => ({
        id: p.nomeProduto ?? p.id,
        nome: p.nomeProduto ?? p.texto,
        nomeItem: p.texto.replace(/^Encontramos uma inconsistência de unidade em\s+/i, ''),
      }));
    salvarCustoNaoDeterminadoSessao(itens);
  }, [resumoAssistentePosImportacao]);

  const contextoRevalidacaoSessao = useMemo(() => {
    const custoSessao = carregarCustoNaoDeterminadoSessao();
    const nomesCusto = new Set(
      custoSessao.map((c) => normalizarTexto(c.nome)).filter(Boolean),
    );
    const idsCustoNaoDeterminado = produtos
      .filter((p) => nomesCusto.has(normalizarTexto(p.nome)))
      .map((p) => p.id);

    return {
      produtos: produtos.map((p) => ({
        id: p.id,
        tipo: p.tipo,
        temFicha: (p.fichas_tecnicas?.length ?? 0) > 0,
        categoria: p.categoria ?? null,
        rendimento: p.rendimento,
        unidade_rendimento: p.unidade_rendimento,
        possuiEmbalagem:
          (p.fichas_tecnicas?.some((f) => (f.custo_embalagem ?? 0) > 0) ?? false) || undefined,
        temUnidadeIncompativel: idsCustoNaoDeterminado.includes(p.id),
      })),
      insumos: insumos.map((i) => ({
        id: i.id,
        custo_embalagem: i.custo_embalagem,
        quantidade_embalagem: i.quantidade_embalagem,
      })),
      classificacaoConfirmada: Boolean(sessaoImportacao?.classificacaoConfirmada),
      idsCustoNaoDeterminado,
    };
  }, [produtos, insumos, sessaoImportacao?.classificacaoConfirmada]);

  const checklistSessao = useMemo<ChecklistSessaoViewModel | null>(() => {
    if (!sessaoImportacao || sessaoImportacao.status !== 'ativa') return null;
    return montarChecklistSessaoImportacao(sessaoImportacao);
  }, [sessaoImportacao]);

  /** Carrega sessão persistida ao entrar na Central e revalida com dados dos módulos. */
  useEffect(() => {
    if (!tenantId) return;
    const carregada = carregarSessaoImportacao(tenantId);
    if (!carregada || carregada.status !== 'ativa') {
      if (!resumoLote) setSessaoImportacao(null);
      return;
    }
    const revalidada = revalidarSessaoImportacao(carregada, {
      ...contextoRevalidacaoSessao,
      classificacaoConfirmada:
        carregada.classificacaoConfirmada ||
        contextoRevalidacaoSessao.classificacaoConfirmada,
    });
    salvarSessaoImportacao(revalidada);
    setSessaoImportacao(revalidada);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revalida quando catálogo muda
  }, [tenantId, produtos, insumos]);

  /** Cria a sessão uma vez ao concluir o lote (não altera a lógica de importação). */
  useEffect(() => {
    if (!tenantId || !resumoLote || etapa !== 'resumo' || !modoLoteFichas) return;
    const chave = `${resumoLote.tempoMs}-${resumoLote.fichasImportadas}`;
    if (sessaoCriadaParaResumoRef.current === chave) return;

    const classificacaoPendente =
      !ocultarClassificacaoInteligente && rascunhoClassificacaoInteligente.length > 0;

    const nova = criarSessaoImportacao({
      tenantId,
      pendenciasResumo: resumoAssistentePosImportacao.pendencias,
      cards: cardsFicha,
      produtos: produtos.map((p) => ({
        id: p.id,
        nome: p.nome,
        tipo: p.tipo,
        categoria: p.categoria ?? null,
      })),
      insumos: insumos.map((i) => ({
        id: i.id,
        nome: i.nome,
        custo_embalagem: i.custo_embalagem,
        quantidade_embalagem: i.quantidade_embalagem,
      })),
      resumoLote,
      classificacaoPendente,
    });

    const revalidada = revalidarSessaoImportacao(nova, {
      ...contextoRevalidacaoSessao,
      classificacaoConfirmada: nova.classificacaoConfirmada,
    });
    salvarSessaoImportacao(revalidada);
    setSessaoImportacao(revalidada);
    sessaoCriadaParaResumoRef.current = chave;
  }, [
    tenantId,
    resumoLote,
    etapa,
    modoLoteFichas,
    resumoAssistentePosImportacao.pendencias,
    cardsFicha,
    produtos,
    insumos,
    ocultarClassificacaoInteligente,
    rascunhoClassificacaoInteligente.length,
    contextoRevalidacaoSessao,
  ]);

  /** Se a classificação inteligente surgir depois da criação da sessão, inclui no acompanhamento. */
  useEffect(() => {
    if (!tenantId || !sessaoImportacao || sessaoImportacao.status !== 'ativa') return;
    const precisa =
      !ocultarClassificacaoInteligente && rascunhoClassificacaoInteligente.length > 0;
    if (!precisa) return;
    if (sessaoImportacao.pendencias.some((p) => p.consulta === 'classificacao-inteligente')) {
      return;
    }
    const atualizada: SessaoImportacao = {
      ...sessaoImportacao,
      classificacaoConfirmada: false,
      totalPendenciasInicial: sessaoImportacao.totalPendenciasInicial + 1,
      pendencias: [
        ...sessaoImportacao.pendencias,
        {
          id: 'classificacao-inteligente',
          modulo: 'classificacao',
          titulo: 'Classificação Inteligente aguardando confirmação',
          justificativa:
            'Revise as sugestões do Assistente antes de concluir a organização dos produtos.',
          ctaRotulo: 'Revisar classificação',
          ctaRota: '/importacao',
          consulta: 'classificacao-inteligente',
          entidadeIds: [],
        },
      ],
      marcos: sessaoImportacao.marcos.map((m) =>
        m.id === 'classificacao-inteligente' ? { ...m, concluido: false } : m,
      ),
    };
    salvarSessaoImportacao(atualizada);
    setSessaoImportacao(atualizada);
  }, [
    tenantId,
    sessaoImportacao,
    ocultarClassificacaoInteligente,
    rascunhoClassificacaoInteligente.length,
  ]);

  const onResolverPendenciaSessao = useCallback(
    (rota: string) => {
      if (rota === '/importacao') {
        return;
      }
      navigate(rota);
    },
    [navigate],
  );

  const progressoPreparacaoPrecificacao = useMemo(() => {
    const qtdCustosFixosAtivos = custosFixos.filter(
      (c) => c.ativo && Number(c.valor) > 0,
    ).length;
    return montarProgressoPreparacaoPrecificacao({
      salarioProducao,
      diasProducaoMes,
      horasProducaoDia,
      proLabore,
      totalCustosFixos,
      qtdCustosFixosAtivos,
      produtos,
    });
  }, [
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
    proLabore,
    totalCustosFixos,
    custosFixos,
    produtos,
  ]);

  const aoSalvarConfigPreparacao = useCallback(async () => {
    await Promise.all([refetchProdutos(), refetchInsumos()]);
    if (tenantId) {
      void queryClient.invalidateQueries({
        queryKey: configuracaoNegocioApiQueryKey(tenantId),
      });
      void queryClient.invalidateQueries({
        queryKey: custosFixosApiQueryKey(tenantId),
      });
    }
  }, [refetchProdutos, refetchInsumos, queryClient, tenantId]);

  const abrirConfigPreparacao = useCallback((id: IdConfigPreparacaoPrecificacao) => {
    if (id === 'tempo-preparo') {
      setAssistenteTempoAberto(true);
      return;
    }
    setModalConfigPrecificacao(id);
  }, []);

  const insumosCompraPorId = useMemo(() => montarMapaInsumosCompra(insumos), [insumos]);

  const sugestaoImportarIngredientes = useMemo(
    () =>
      deveSugerirImportarIngredientesPrimeiro({
        cards: cardsFicha,
        insumosPorId: insumosCompraPorId,
      }),
    [cardsFicha, insumosCompraPorId],
  );

  const catalogoSugerido = useMemo(
    () => detectarPossivelAbaIngredientes(catalogosDetectados),
    [catalogosDetectados],
  );

  const insumosExistentes = useMemo(
    () =>
      insumos.map((i) => ({
        id: i.id,
        nome: nomeFormularioInsumo(i.nome),
        categoria: (isEmbalagemInsumo(i) ? 'embalagem' : 'ingrediente') as
          | 'ingrediente'
          | 'embalagem',
        version: i.version ?? null,
        unidade_base: i.unidade_base,
      })),
    [insumos],
  );

  const produtosExistentes = useMemo(
    () =>
      produtos.map((p) => ({
        id: p.id,
        nome: p.nome,
        version: p.version ?? null,
      })),
    [produtos],
  );

  const insumosPorNome = useMemo(() => {
    const map = new Map<string, string>();
    for (const i of insumosExistentes) {
      map.set(normalizarTexto(i.nome), i.id);
    }
    return map;
  }, [insumosExistentes]);

  const produtosPorNome = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of produtosExistentes) {
      map.set(normalizarTexto(p.nome), p.id);
    }
    return map;
  }, [produtosExistentes]);

  const contextoMotor = useMemo(
    () => ({
      insumosExistentes,
      produtosExistentes,
      nomeArquivo: planilha?.nomeArquivo,
      // Fallback de nome de arquivo → produto SOMENTE no adapter de fichas (nunca no de insumos)
      nomeProdutoPadrao: undefined,
      persistenciaInsumos: {
        criar: async (input: Parameters<typeof criarPayloadApiFromForm>[0]) => {
          await createInsumo(criarPayloadApiFromForm(input));
        },
        atualizar: async (
          input: Parameters<typeof criarPayloadApiFromForm>[0] & {
            id: string;
            version?: number | null;
          },
        ) => {
          const { id, version, ...form } = input;
          await updateInsumo(id, atualizarPayloadApiFromForm(form, { version, ativo: true }));
        },
      },
      persistenciaProdutos: {
        criar: async (input: Parameters<typeof criarPayloadApi>[0]) => {
          await createProduct(criarPayloadApi(input));
        },
        atualizar: async (
          input: Parameters<typeof criarPayloadApi>[0] & {
            id: string;
            version?: number | null;
          },
        ) => {
          const { id, version, ...form } = input;
          await updateProduct(
            id,
            atualizarProdutoPayload(form, { version, ativo: true }),
          );
        },
      },
      persistenciaFichas: {
        criarProduto: async (input: Parameters<typeof criarPayloadApi>[0]) => {
          const criado = await createProduct(criarPayloadApi(input));
          return { id: criado.id, nome: criado.nome };
        },
        criarInsumo: async (input: Parameters<typeof criarPayloadApiFromForm>[0]) => {
          const criado = await createInsumo(criarPayloadApiFromForm(input));
          return { id: criado.id, nome: nomeFormularioInsumo(criado.nome) };
        },
        salvarFicha: (produtoId: string, body: Parameters<typeof saveFichaTecnicaApi>[1]) =>
          saveFichaTecnicaApi(produtoId, body),
        obterFicha: async (produtoId: string) => {
          const detail = await fetchFichaTecnicaByProduto(produtoId);
          if (!detail) return { itens: [] };
          return {
            itens: detail.itens.map((row) => ({
              tipoItem: row.tipoItem,
              insumoId: row.insumoId,
              preparoProdutoId: row.preparoProdutoId,
              quantidade: Number(row.quantidade),
            })),
          };
        },
        resolverProdutoId: (nomeNorm: string) => produtosPorNome.get(nomeNorm),
        resolverInsumoId: (nomeNorm: string) => insumosPorNome.get(nomeNorm),
      },
    }),
    [insumosExistentes, produtosExistentes, insumosPorNome, produtosPorNome, planilha?.nomeArquivo],
  );

  const resetar = useCallback(() => {
    homologWarn('resetar(): limpando stashFichasPausadas e estado', {
      stashAntes: stashFichasPausadas
        ? stashFichasPausadas.itensLote.map((i) => i.nomeAba)
        : null,
    });
    setEstado(estadoInicial());
    setModoLoteFichas(false);
    setItensLote([]);
    setCardsFicha([]);
    setLinhasOrfasFicha([]);
    setDescartesFicha([]);
    setResumoLote(null);
    setCabecalhosLote([]);
    setCatalogosDetectados([]);
    setFaseOrientacaoFichas('idle');
    setStashFichasPausadas(null);
    setFasePlanilhaMista('idle');
    setAnaliseWorkbookMisto(null);
    setMensagemAnaliseLote('');
    setCorrecoes([]);
    setStatsCorrecoes(null);
    setRascunhoCategorias([]);
    setRascunhoClassificacaoInteligente([]);
    setOcultarClassificacao(false);
    setOcultarClassificacaoInteligente(false);
    setSalvandoClassificacaoInteligente(false);
    setFaseEmbalagem('idle');
    setModalPalavrasEmbalagemAberto(false);
    setConfirmacaoEmbalagemAberta(false);
    setCandidatosEmbalagem([]);
    setSessaoEmbalagens({ ativa: false, palavras: [] });
    setPendingUpload(null);
    setAssistenteTempoAberto(false);
    setModalConfigPrecificacao(null);
    setAdiadosConfigPreparacao([]);
    // Mantém a Sessão de Importação no storage — só some com Finalizar / tudo resolvido.
    setSessaoImportacao(carregarSessaoImportacao(tenantId));
    sessaoCriadaParaResumoRef.current = null;
    if (inputRef.current) inputRef.current.value = '';
  }, [tenantId]);

  const finalizarSessaoImportacao = useCallback(() => {
    encerrarSessaoImportacao(tenantId);
    setSessaoImportacao(null);
    sessaoCriadaParaResumoRef.current = null;
    resetar();
  }, [tenantId, resetar]);

  /** Se a Revisão abriu sem cards mas há itensLote de fichas, remonta (anti tela vazia). */
  useEffect(() => {
    if (
      etapa === 'previsualizacao' &&
      tipoId === 'fichas' &&
      itensLote.length > 0 &&
      deveUsarFluxoFichasLote(itensLote) &&
      cardsFicha.length === 0 &&
      faseOrientacaoFichas !== 'sugerir'
    ) {
      homologWarn('9c. useEffect remonta cards (Revisão sem cards + itensLote>0)', {
        qtdItensLote: itensLote.length,
        nomes: itensLote.map((i) => i.nomeAba ?? i.nomeArquivo),
      });
      const { cards, linhasOrfas, descartes } = construirFichasLote(itensLote, {
        produtos: produtosExistentes,
        insumos: insumosExistentes,
        mapeamento,
      });
      homologLog('9c. resultado remount', {
        qtdCards: cards.length,
        qtdOrfas: linhasOrfas.length,
        qtdDescartes: descartes?.length ?? 0,
      });
      setCardsFicha(cards);
      setLinhasOrfasFicha(linhasOrfas);
      setDescartesFicha(descartes ?? []);
      if (!modoLoteFichas) setModoLoteFichas(true);
    }
  }, [
    etapa,
    tipoId,
    itensLote,
    cardsFicha.length,
    faseOrientacaoFichas,
    mapeamento,
    produtosExistentes,
    insumosExistentes,
    modoLoteFichas,
  ]);

  /** Pendência visual de categoria (Doce/Salgado) — só UX sobre dados já existentes. */
  useEffect(() => {
    if (etapa === 'previsualizacao' && tipoId === 'produtos') {
      const itens: ItemClassificacaoCategoria[] = linhas
        .filter((l) => l.registro && 'nome' in (l.registro as object))
        .map((l) => {
          const reg = l.registro as RegistroProdutoImportacao;
          return {
            id: `linha-${l.indice}`,
            nome: reg.nome,
            categoria: reg.categoria ?? null,
          };
        })
        .filter((i) => i.nome.trim());
      setRascunhoCategorias(itens);
      setOcultarClassificacao(false);
      return;
    }
  }, [etapa, tipoId, linhas]);

  /**
   * Classificação Inteligente — somente após a Central concluir o lote de fichas.
   * Não roda durante a importação; gera sugestões sem aplicar.
   * Preserva escolhas do usuário se o catálogo de produtos atualizar depois.
   */
  useEffect(() => {
    if (etapa !== 'resumo') return;
    if (!resumoLote || (resumoLote.fichasImportadas ?? 0) <= 0) {
      setRascunhoClassificacaoInteligente([]);
      return;
    }
    if (ocultarClassificacaoInteligente) return;

    const entradas = montarEntradasClassificacaoInteligente({
      cards: cardsFicha,
      produtos: produtos.map((p) => ({
        id: p.id,
        nome: p.nome,
        tipo: p.tipo,
        categoria: p.categoria ?? null,
      })),
    });

    if (entradas.length === 0) {
      setRascunhoClassificacaoInteligente([]);
      return;
    }

    const resultado = analisarClassificacaoInteligenteProdutos(entradas);
    setRascunhoClassificacaoInteligente((prev) => {
      if (prev.length === 0) return resultado.sugestoes;
      const escolhaPorNome = new Map(
        prev.map((s) => [normalizarTexto(s.nome), s.escolha] as const),
      );
      return resultado.sugestoes.map((s) => ({
        ...s,
        escolha: escolhaPorNome.get(normalizarTexto(s.nome)) ?? s.escolha,
      }));
    });
  }, [etapa, resumoLote, cardsFicha, produtos, ocultarClassificacaoInteligente]);

  const aplicarRascunhoCategoriasNasLinhas = (itens: ItemClassificacaoCategoria[]) => {
    setRascunhoCategorias(itens);
    if (tipoId !== 'produtos') return;
    setEstado((s) => ({
      ...s,
      linhas: s.linhas.map((linha) => {
        const item = itens.find((i) => i.id === `linha-${linha.indice}`);
        if (!item || !linha.registro) return linha;
        const reg = linha.registro as RegistroProdutoImportacao;
        return {
          ...linha,
          registro: { ...reg, categoria: item.categoria },
        };
      }),
    }));
  };

  const confirmarClassificacaoInteligente = async () => {
    if (rascunhoClassificacaoInteligente.length === 0) return;
    setSalvandoClassificacaoInteligente(true);
    try {
      let salvos = 0;
      for (const item of rascunhoClassificacaoInteligente) {
        const produto = produtos.find((p) => p.id === item.produtoId);
        if (!produto) continue;
        const { tipo, categoria } = escolhaParaTipoCategoria(item.escolha, produto.tipo);
        await updateProduct(
          produto.id,
          atualizarProdutoPayload(
            {
              nome: produto.nome,
              tipo,
              preco_venda: produto.preco_venda,
              custo_compra: produto.custo_compra,
              rendimento: produto.rendimento,
              tempo_producao: produto.tempo_producao,
              categoria,
              unidade_rendimento: produto.unidade_rendimento,
            },
            {
              version: produto.version,
              ativo: produto.ativo,
              incluir_custo_fixo: produto.incluir_custo_fixo,
            },
          ),
        );
        salvos += 1;
      }
      if (tenantId) {
        void queryClient.invalidateQueries({ queryKey: productsApiQueryKey(tenantId) });
      }
      toast.success(
        salvos === 1
          ? 'Classificação confirmada'
          : `${salvos} classificações confirmadas`,
      );
      setOcultarClassificacaoInteligente(true);
      marcarClassificacaoConfirmadaNaSessao(tenantId);
      setSessaoImportacao((prev) => {
        const atual = carregarSessaoImportacao(tenantId) ?? prev;
        if (!atual) return prev;
        const revalidada = revalidarSessaoImportacao(atual, {
          ...contextoRevalidacaoSessao,
          classificacaoConfirmada: true,
        });
        salvarSessaoImportacao(revalidada);
        return revalidada;
      });
    } catch {
      toast.error('Não foi possível salvar as classificações. Tente de novo.');
    } finally {
      setSalvandoClassificacaoInteligente(false);
    }
  };

  const invalidarCaches = useCallback(() => {
    if (!tenantId) return;
    void queryClient.invalidateQueries({ queryKey: insumosApiQueryKey(tenantId) });
    void queryClient.invalidateQueries({ queryKey: productsApiQueryKey(tenantId) });
    void queryClient.invalidateQueries({ queryKey: technicalSheetsApiQueryKey(tenantId) });
  }, [queryClient, tenantId]);

  const handleArquivos = async (lista: FileList | File[] | null) => {
    const arquivos = lista ? Array.from(lista) : [];
    if (arquivos.length === 0) return;

    try {
      const { itens, avisos, catalogosDetectados: cats } = await expandirFontesImportacao(arquivos);
      setCatalogosDetectados(cats);
      if (avisos.length > 0) {
        toast.message(avisos[0]);
      }

      logPipelineEtapa('fichas detectadas (retorno expandirFontesImportacao)', {
        qtd: itens.length,
        nomes: itens.map((i) => i.nomeAba ?? i.nomeArquivo),
        extra: {
          qtdCatalogos: cats.length,
          nomeProdutoSugerido: itens.map((i) => i.nomeProdutoSugerido),
        },
      });

      const estruturaOk = analisarEstruturaWorkbook({
        itensFicha: itens,
        catalogos: cats,
      });

      logPipelineEtapa('após validação estrutural (analisarEstruturaWorkbook.itensFicha)', {
        qtd: estruturaOk.itensFicha.length,
        nomes: estruturaOk.itensFicha.map((i) => i.nomeAba ?? i.nomeArquivo),
        descartes: itens
          .filter(
            (i) =>
              !estruturaOk.itensFicha.some(
                (f) => f.id === i.id || (f.nomeAba ?? f.nomeArquivo) === (i.nomeAba ?? i.nomeArquivo),
              ),
          )
          .map((i) => ({
            nome: i.nomeAba ?? i.nomeArquivo,
            regra: 'analisarEstruturaWorkbook filtro itensFicha',
            motivo:
              'abaPareceTabelaFicha=false OU abaPareceQualquerCatalogo=true',
          })),
      });

      const qtdCatalogosUteis = estruturaOk.catalogos.filter(
        (c) => c.confianca !== 'baixa',
      ).length;
      const roteamento = decidirRoteamentoFontesImportacao({
        itens,
        mistoConfirmavel: estruturaOk.mistoConfirmavel,
        mistoAmbiguo: estruturaOk.mistoAmbiguo,
        qtdCatalogosUteis,
        qtdFichasReais: estruturaOk.itensFicha.length,
      });

      homologLog('2. Estrutura workbook (Central)', {
        qtdItensBrutos: itens.length,
        nomesItensBrutos: itens.map((i) => i.nomeAba ?? i.nomeArquivo),
        qtdCatalogosDetectados: cats.length,
        abasCatalogo: cats.map((c) => c.nomeAba),
        qtdCatalogosUteis,
        qtdFichasReais: estruturaOk.itensFicha.length,
        nomesFichasReais: estruturaOk.itensFicha.map((i) => i.nomeAba ?? i.nomeArquivo),
        contagens: estruturaOk.contagens,
        mistoConfirmavel: estruturaOk.mistoConfirmavel,
        mistoAmbiguo: estruturaOk.mistoAmbiguo,
        catalogosTipo: estruturaOk.catalogos.map((c) => ({
          aba: c.nomeAba,
          tipo: c.tipo,
          confianca: c.confianca,
          linhas: c.qtdLinhas,
        })),
      });

      homologLog('3. Resultado decidirRoteamentoFontesImportacao', {
        roteamento: roteamento.tipo,
        usandoNovoRoteador: true,
        qtdFichasReais: estruturaOk.itensFicha.length,
        qtdCatalogosUteis,
        qtdItensBrutos: itens.length,
        qtdCatalogosDetectados: cats.length,
      });

      homologLog('4. Antes da Central escolher o fluxo', {
        catalogo: qtdCatalogosUteis,
        itensFicha: estruturaOk.itensFicha.length,
        estruturaOk: {
          mistoConfirmavel: estruturaOk.mistoConfirmavel,
          mistoAmbiguo: estruturaOk.mistoAmbiguo,
          somenteFichas: estruturaOk.somenteFichas,
          contagens: estruturaOk.contagens,
          itensBrutos: itens.length,
          itensFichaFiltrados: estruturaOk.itensFicha.length,
          catalogosDetectados: cats.length,
        },
        stashAtualAntes: stashFichasPausadas
          ? {
              qtd: stashFichasPausadas.itensLote.length,
              nomes: stashFichasPausadas.itensLote.map((i) => i.nomeAba),
            }
          : null,
      });

      if (roteamento.tipo === 'misto-confirmavel' || roteamento.tipo === 'misto-ambiguo') {
        const itensParaLote =
          estruturaOk.itensFicha.length > 0 ? estruturaOk.itensFicha : itens;
        homologLog('4b. Fluxo escolhido: MISTO → setItensLote', {
          fase: roteamento.tipo === 'misto-confirmavel' ? 'confirmacao' : 'ambiguo',
          qtdSetItensLote: itensParaLote.length,
          fichasQueVaoParaItensLote: itensParaLote.map((i) => i.nomeAba ?? i.nomeArquivo),
          cardsFichaSeraoZerados: true,
          etapaApos: 'arquivo (confirmação mista)',
        });
        setAnaliseWorkbookMisto(estruturaOk);
        setFasePlanilhaMista(roteamento.tipo === 'misto-confirmavel' ? 'confirmacao' : 'ambiguo');
        // Sempre as fichas reais no lote — catálogo fica em catalogosDetectados / stash
        setItensLote(itensParaLote);
        setModoLoteFichas(true);
        setResumoLote(null);
        setCardsFicha([]);
        setEstado((s) => ({
          ...s,
          erroArquivo: null,
          planilha: (estruturaOk.itensFicha[0] ?? itens[0])?.planilha ?? null,
          analise: null,
          tipoId: 'fichas',
          etapa: 'arquivo',
        }));
        return;
      }

      if (roteamento.tipo === 'lote-fichas') {
        const itensFicha =
          estruturaOk.itensFicha.length > 0 ? estruturaOk.itensFicha : itens;
        homologLog('4b. Fluxo escolhido: LOTE-FICHAS → setItensLote', {
          qtd: itensFicha.length,
          nomes: itensFicha.map((i) => i.nomeAba ?? i.nomeArquivo),
          fallbackUsouItensBrutos: estruturaOk.itensFicha.length === 0,
        });
        setModoLoteFichas(true);
        setItensLote(itensFicha);
        setResumoLote(null);
        setCardsFicha([]);
        setLinhasOrfasFicha([]);
        setDescartesFicha([]);
        setMensagemAnaliseLote(
          `Analisando planilha${itensFicha.length === 1 ? '' : 's'}… As linhas serão agrupadas por produto.`,
        );
        setPendingUpload({ kind: 'lote', itens: itensFicha });
        setFaseEmbalagem('pergunta');
        setEstado((s) => ({
          ...s,
          erroArquivo: null,
          planilha: itensFicha[0]?.planilha ?? null,
          analise: null,
          tipoId: 'fichas',
          etapa: 'arquivo',
        }));
        return;
      }

      // Fluxo unitário — só quando NÃO há fichas no workbook
      homologWarn('4b. Fluxo escolhido: UNITÁRIO (sem stash de fichas)', {
        roteamento: roteamento.tipo,
        motivoFinalizacaoProvavel:
          'stashFichasPausadas permanecerá null → após insumos, deveMostrarResumoFinalImportacao=true',
        fichasDescartadasAqui: itens
          .filter((i) => i.nomeAba)
          .map((i) => i.nomeAba),
        qtdFichasReaisEra: estruturaOk.itensFicha.length,
        setItensLote: '[] (zerado explicitamente)',
      });
      setModoLoteFichas(false);
      setItensLote([]);
      const arquivo = arquivos[0];
      const erro = validarArquivoImportacao(arquivo);
      if (erro) {
        setEstado((s) => ({ ...s, erroArquivo: erro.mensagem }));
        return;
      }
      const planilhaJaDetectada =
        roteamento.tipo === 'unitario-catalogo'
          ? materializarCatalogoParaImportacaoInsumos(estruturaOk.catalogos) ??
            itens[0]?.planilha ??
            null
          : itens[0]?.planilha ?? null;
      const lida = planilhaJaDetectada ?? (await lerPlanilhaArquivo(arquivo));
      const resultadoAnalise = analisarPlanilha(lida);
      setPendingUpload({ kind: 'unitario', planilha: lida, analise: resultadoAnalise });
      setFaseEmbalagem('pergunta');
      setEstado((s) => ({
        ...s,
        erroArquivo: null,
        planilha: lida,
        analise: resultadoAnalise,
        tipoId: resultadoAnalise.sugestaoAutomatica,
        etapa: 'arquivo',
      }));
    } catch (err) {
      logPipelineErro('handleArquivos', err);
      setEstado((s) => ({
        ...s,
        erroArquivo: err instanceof Error ? err.message : 'Não foi possível ler os arquivos.',
      }));
    }
  };

  const avancarParaAnaliseAposEmbalagens = (sessao: {
    ativa: boolean;
    palavras: string[];
  }) => {
    setSessaoEmbalagens(sessao);
    setFaseEmbalagem('idle');
    const pending = pendingUpload;
    setPendingUpload(null);
    if (!pending) {
      setEstado((s) => ({ ...s, etapa: 'analise' }));
      return;
    }
    if (pending.kind === 'lote') {
      homologLog('4c. avancarParaAnaliseAposEmbalagens → setItensLote(pending)', {
        qtd: pending.itens.length,
        nomes: pending.itens.map((i) => i.nomeAba ?? i.nomeArquivo),
        nomeProdutoSugerido: pending.itens.map((i) => i.nomeProdutoSugerido),
      });
      setModoLoteFichas(true);
      setItensLote(pending.itens);
      setEstado((s) => ({
        ...s,
        planilha: pending.itens[0]?.planilha ?? null,
        analise: null,
        tipoId: 'fichas',
        etapa: 'analise',
      }));
      return;
    }
    setModoLoteFichas(false);
    setEstado((s) => ({
      ...s,
      planilha: pending.planilha,
      analise: pending.analise,
      tipoId: pending.analise.sugestaoAutomatica,
      etapa: 'analise',
    }));
  };

  const responderEmbalagensNao = () => {
    avancarParaAnaliseAposEmbalagens({ ativa: false, palavras: [] });
  };

  const responderEmbalagensSim = () => {
    const salvas = carregarPalavrasEmbalagem(tenantId);
    if (salvas.length > 0) {
      avancarParaAnaliseAposEmbalagens({ ativa: true, palavras: salvas });
      return;
    }
    setModalPalavrasEmbalagemAberto(true);
  };

  const confirmarPalavrasEmbalagem = (palavras: string[]) => {
    salvarPalavrasEmbalagem(tenantId, palavras);
    setModalPalavrasEmbalagemAberto(false);
    avancarParaAnaliseAposEmbalagens({ ativa: true, palavras });
  };

  const aplicarEmbalagensConfirmadas = (nomesNormalizados: string[]) => {
    const setNomes = new Set(nomesNormalizados);
    setEstado((s) => ({
      ...s,
      linhas: s.linhas.map((linha) => {
        const reg = linha.registro as RegistroInsumoImportacao | null;
        if (!reg || !('nome' in reg)) return linha;
        if (!setNomes.has(normalizarTexto(reg.nome))) return linha;
        return {
          ...linha,
          registro: {
            ...reg,
            categoria: 'embalagem',
            unidade: 'unidade',
          },
        };
      }),
    }));
    setConfirmacaoEmbalagemAberta(false);
    toast.success(
      nomesNormalizados.length === 1
        ? '1 embalagem confirmada para esta importação.'
        : `${nomesNormalizados.length} embalagens confirmadas para esta importação.`,
    );
  };

  const tentarSugerirEmbalagensNasLinhas = (
    preview: LinhaPreVisualizacao<unknown>[],
    tipo: TipoImportacaoId | null,
  ) => {
    if (!sessaoEmbalagens.ativa || sessaoEmbalagens.palavras.length === 0) return;
    if (tipo !== 'insumos') return;
    const nomes = preview
      .map((l) => {
        const reg = l.registro as RegistroInsumoImportacao | null;
        return reg && 'nome' in reg ? reg.nome : '';
      })
      .filter(Boolean);
    const candidatos = detectarEmbalagensSugeridas({
      nomes,
      palavras: sessaoEmbalagens.palavras,
    });
    if (candidatos.length === 0) return;
    setCandidatosEmbalagem(candidatos);
    setConfirmacaoEmbalagemAberta(true);
  };

  const avancarParaMapeamentoAposTipo = (tipoEscolhido: TipoImportacaoId) => {
    if (modoLoteFichas) {
      const sugestao = sugerirMapeamentoLoteFichas(itensLote);
      homologLog('8z. avancarParaMapeamentoAposTipo (lote)', {
        qtdItensLote: itensLote.length,
        nomes: itensLote.map((i) => i.nomeAba ?? i.nomeArquivo),
        nomeProdutoSugerido: itensLote.map((i) => i.nomeProdutoSugerido),
        mapeamentoSugerido: sugestao.mapeamento,
        cabecalhosUniao: sugestao.cabecalhosUniao,
      });
      logPipelineEtapa('após sugestão de mapeamento (normalização de colunas)', {
        qtd: itensLote.length,
        nomes: itensLote.map((i) => i.nomeAba ?? i.nomeArquivo),
        extra: {
          mapeamento: sugestao.mapeamento,
          mapeamentoVazio: Object.values(sugestao.mapeamento).every((v) => !v),
          cabecalhosUniao: sugestao.cabecalhosUniao,
        },
      });
      setCabecalhosLote(sugestao.cabecalhosUniao);
      setEstado((s) => ({
        ...s,
        tipoId: 'fichas',
        mapeamento: sugestao.mapeamento,
        mensagemMapeamento: sugestao.mensagemAssistente,
        etapa: 'mapeamento',
      }));
      return;
    }

    if (!planilha) return;
    const adapter = obterAdapterImportacao(tipoEscolhido);
    if (!adapter) {
      toast.error('Tipo de importação não suportado.');
      return;
    }
    const sugestao = sugerirMapeamentoColunas(planilha.cabecalhos, adapter.definicao);
    setEstado((s) => ({
      ...s,
      tipoId: tipoEscolhido,
      mapeamento: sugestao.mapeamento,
      mensagemMapeamento: sugestao.mensagemAssistente,
      etapa: 'mapeamento',
    }));
  };

  const confirmarTipoEAvancar = (tipoEscolhido: TipoImportacaoId) => {
    const escolhendoFichas = modoLoteFichas || tipoEscolhido === 'fichas';
    // Base processada antes: fluxo misto confirmável (Ingredientes → Fichas), não o alerta.
    const baseSeraProcessadaAntes = Boolean(analiseWorkbookMisto?.mistoConfirmavel);
    if (
      escolhendoFichas &&
      deveMostrarOrientacaoEscolhaFichas({
        faseOrientacao: faseOrientacaoFichas,
        baseSeraProcessadaAntes,
      })
    ) {
      const totalFichas = modoLoteFichas
        ? Math.max(1, itensLote.length)
        : 1;
      const totalIngredientesEstimado = modoLoteFichas
        ? itensLote.reduce((acc, i) => acc + i.planilha.linhas.length, 0)
        : (planilha?.linhas.length ?? 0);
      setSugestaoOrientacaoEscolha(
        montarSugestaoOrientacaoEscolhaFichas({
          totalFichas,
          totalIngredientesEstimado,
        }),
      );
      setFaseOrientacaoFichas('sugerir');
      setEstado((s) => ({ ...s, tipoId: 'fichas' }));
      return;
    }

    avancarParaMapeamentoAposTipo(tipoEscolhido);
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

  const irParaPreVisualizacao = (
    planilhaFonte?: PlanilhaLida,
    itensFonte?: ItemImportacao[],
  ) => {
    const itens = itensFonte ?? itensLote;
    // Regressão: após insumos → retomada, modoLote podia ficar false enquanto
    // itensLote ainda tinha fichas. A UI caía na tabela unitária vazia
    // (Registro/Detalhes/Status) em vez de RevisaoFichasLote.
    const deveRevisaoLote = deveExibirRevisaoFichasLote({
      modoLoteFichas,
      tipoId,
      qtdItensLote: itens.length,
      fluxoLoteElegivel: itens.length > 0 && deveUsarFluxoFichasLote(itens),
    });

    homologLog('9. irParaPreVisualizacao → props da revisão', {
      qtdItensFonte: itensFonte?.length ?? null,
      qtdItensLoteEstado: itensLote.length,
      qtdItensUsados: itens.length,
      nomesItens: itens.map((i) => i.nomeAba ?? i.nomeArquivo),
      nomeProdutoSugerido: itens.map((i) => i.nomeProdutoSugerido),
      modoLoteFichas,
      tipoId,
      deveRevisaoLote,
      qtdCardsFichaAntes: cardsFicha.length,
      mapeamentoVazio: Object.values(mapeamento).every((v) => !v),
      mapeamentoAtivo: Object.entries(mapeamento)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}→${v}`),
    });
    if (deveRevisaoLote && Object.values(mapeamento).every((v) => !v)) {
      homologWarn('9. CRÍTICO: irParaPreVisualizacao com mapeamento VAZIO', {
        efeito:
          'construirPreVisualizacaoFichas descarta todas as linhas (sem ingrediente) → 0 cards',
        qtdItens: itens.length,
      });
    }

    if (deveRevisaoLote) {
      if (!modoLoteFichas) setModoLoteFichas(true);
      const { cards, linhasOrfas, descartes } = construirFichasLote(
        itens,
        {
          produtos: produtosExistentes,
          insumos: insumosExistentes,
          mapeamento,
        },
        // Preserva decisões/rematch da retomada (jornada mista) ao confirmar mapeamento.
        cardsFicha.length > 0 ? cardsFicha : undefined,
      );
      homologLog('9b. setCardsFicha / setItens implícito → RevisaoFichasLote', {
        qtdCards: cards.length,
        nomesCards: cards.map((c) => c.nomeProduto),
        qtdLinhasOrfas: linhasOrfas.length,
        qtdDescartes: descartes?.length ?? 0,
        qtdItensEntrada: itens.length,
        propCardsDaTela: 'cardsFicha (via setCardsFicha)',
        zeroAqui: cards.length === 0,
      });
      homologLog('9. setCardsFicha()', {
        cardsLength: cards.length,
        nomesCards: cards.map((c) => c.nomeProduto),
        origem: 'irParaPreVisualizacao',
      });
      if (itens.length > 0 && cards.length === 0) {
        homologWarn('9b. ZERO cards na entrada da Revisão', {
          variavel: 'cardsFicha',
          arquivo: 'CentralImportacao.tsx → irParaPreVisualizacao',
          funcaoQueZerou: 'construirFichasLote / agruparLinhasPorProduto',
        });
      }
      setCardsFicha(cards);
      setLinhasOrfasFicha(linhasOrfas);
      setDescartesFicha(descartes ?? []);
      const sugestao = deveSugerirImportarIngredientesPrimeiro({
        cards,
        insumosPorId: insumosCompraPorId,
      });
      setFaseOrientacaoFichas((prev) =>
        prev === 'dispensada'
          ? 'dispensada'
          : sugestao.sugerir
            ? 'sugerir'
            : 'dispensada',
      );
      setEstado((s) => ({ ...s, etapa: 'previsualizacao', tipoId: 'fichas' }));
      return;
    }

    const planilhaAtual = planilhaFonte ?? planilha;
    if (!planilhaAtual || !tipoId) return;
    const adapter = obterAdapterImportacao(tipoId);
    if (!adapter) return;
    const preview = adapter.construirPreVisualizacao({
      linhas: planilhaAtual.linhas,
      mapeamento,
      contexto: contextoMotor,
    });
    setEstado((s) => ({
      ...s,
      planilha: planilhaAtual,
      linhas: preview as LinhaPreVisualizacao<unknown>[],
      etapa: 'previsualizacao',
    }));
    tentarSugerirEmbalagensNasLinhas(preview as LinhaPreVisualizacao<unknown>[], tipoId);
  };

  const coletarCorrecoesAtuais = (): CorrecaoInteligente[] => {
    if (modoLoteFichas) {
      return itensLote.flatMap(
        (item) =>
          analisarCorrecoesFichas({
            linhas: item.planilha.linhas,
            mapeamento,
            origemItemId: item.id,
          }).correcoes,
      );
    }
    if (!planilha || !tipoId) return [];
    if (tipoId === 'fichas') {
      return analisarCorrecoesFichas({
        linhas: planilha.linhas,
        mapeamento,
      }).correcoes;
    }
    if (tipoId === 'insumos') {
      return analisarCorrecoesInsumos({
        linhas: planilha.linhas,
        mapeamento,
      }).correcoes;
    }
    return [];
  };

  const irParaCorrecoesOuRevisao = () => {
    if (!modoLoteFichas && tipoId === 'produtos') {
      irParaPreVisualizacao();
      return;
    }
    const lista = coletarCorrecoesAtuais();
    if (lista.length === 0) {
      setCorrecoes([]);
      setStatsCorrecoes(null);
      irParaPreVisualizacao();
      return;
    }
    setCorrecoes(lista);
    setEstado((s) => ({ ...s, etapa: 'correcoes' }));
  };

  const confirmarCorrecoesEAvancar = () => {
    if (correcoesImpedemAvanco(correcoes)) {
      toast.error('Escolha as unidades pendentes antes de continuar.');
      return;
    }
    const stats = estatisticasDasCorrecoesAceitas(correcoes);
    setStatsCorrecoes(stats);

    if (modoLoteFichas) {
      const itensCorrigidos = aplicarCorrecoesNosItensLote(itensLote, correcoes);
      setItensLote(itensCorrigidos);
      irParaPreVisualizacao(undefined, itensCorrigidos);
      return;
    }

    if (!planilha || !tipoId) return;
    const planilhaCorrigida = aplicarCorrecoesNaPlanilha(planilha, correcoes);
    irParaPreVisualizacao(planilhaCorrigida);
  };

  const voltarDaRevisao = () => {
    setEstado((s) => ({
      ...s,
      etapa: correcoes.length > 0 ? 'correcoes' : 'mapeamento',
    }));
  };

  const continuarComFichasMesmoAssim = () => {
    const veioDaEscolhaNaAnalise = etapa === 'analise';
    setFaseOrientacaoFichas('dispensada');
    setSugestaoOrientacaoEscolha(null);
    if (veioDaEscolhaNaAnalise) {
      avancarParaMapeamentoAposTipo('fichas');
    }
  };

  const iniciarImportacaoCatalogoDoArquivo = (catalogosFonte?: AnaliseEstruturaWorkbook['catalogos']) => {
    const analise = analiseWorkbookMisto;
    if (!analise) {
      homologWarn('5. iniciarImportacaoCatalogo: analiseWorkbookMisto é null');
      return;
    }
    const catalogos = catalogosFonte ?? analise.catalogos;
    const planilhaCatalogo = materializarCatalogoParaImportacaoInsumos(catalogos);

    homologLog('5. Antes de iniciar preparação dos ingredientes', {
      qtdFichasEmItensLote: itensLote.length,
      nomesFichasEmItensLote: itensLote.map((i) => i.nomeAba ?? i.nomeArquivo),
      qtdFichasNaAnalise: analise.itensFicha.length,
      nomesFichasNaAnalise: analise.itensFicha.map((i) => i.nomeAba ?? i.nomeArquivo),
      planilhaCatalogoOk: Boolean(planilhaCatalogo),
      ondeFichasDevemIr: 'stashFichasPausadas.itensLote (estado React local)',
    });

    if (!planilhaCatalogo) {
      toast.message(
        'Não foi possível montar a base de ingredientes automaticamente. Continue com as fichas ou envie a aba de ingredientes.',
      );
      setFasePlanilhaMista('idle');
      setAnaliseWorkbookMisto(null);
      setPendingUpload({ kind: 'lote', itens: itensLote });
      setFaseEmbalagem('pergunta');
      return;
    }

    setStashFichasPausadas({
      itensLote,
      cardsFicha: [],
      mapeamento: {},
      cabecalhosLote: [],
      correcoes: [],
      catalogosDetectados,
    });

    homologLog('5b. Stash criado antes de limpar itensLote', {
      qtdNoStash: itensLote.length,
      nomesNoStash: itensLote.map((i) => i.nomeAba ?? i.nomeArquivo),
      aviso:
        itensLote.length === 0
          ? 'STASH VAZIO — após insumos a Central vai FINALIZAR (deveMostrarResumoFinalImportacao)'
          : 'stash com fichas — transição esperada após insumos',
    });

    const resultadoAnalise = analisarPlanilha(planilhaCatalogo);
    setFasePlanilhaMista('idle');
    setAnaliseWorkbookMisto(null);
    setModoLoteFichas(false);
    // Evita estado híbrido: fichas ficam só no stash; ativo = catálogo unitário.
    setItensLote([]);
    setCardsFicha([]);
    setLinhasOrfasFicha([]);
    setDescartesFicha([]);
    setCabecalhosLote([]);
    setPendingUpload({
      kind: 'unitario',
      planilha: planilhaCatalogo,
      analise: resultadoAnalise,
    });
    setFaseEmbalagem('pergunta');
    setEstado((s) => ({
      ...s,
      erroArquivo: null,
      planilha: planilhaCatalogo,
      analise: resultadoAnalise,
      tipoId: 'insumos',
      etapa: 'arquivo',
      mapeamento: {},
      linhas: [],
    }));
    toast.message(
      'Vamos começar pelos ingredientes e embalagens. Depois continuamos com as fichas técnicas deste arquivo.',
    );
  };

  const continuarFichasSemBaseDoArquivo = () => {
    homologLog('4d. continuarFichasSemBaseDoArquivo → pending lote', {
      qtdItensLote: itensLote.length,
      nomes: itensLote.map((i) => i.nomeAba ?? i.nomeArquivo),
      nomeProdutoSugerido: itensLote.map((i) => i.nomeProdutoSugerido),
    });
    setFasePlanilhaMista('idle');
    setAnaliseWorkbookMisto(null);
    setPendingUpload({ kind: 'lote', itens: itensLote });
    setFaseEmbalagem('pergunta');
  };

  const pausarFichasParaImportarIngredientes = () => {
    const itensParaGuardar =
      itensLote.length > 0
        ? itensLote
        : planilha
          ? [
              {
                id: 'unitario-fichas-pausadas',
                nomeArquivo: planilha.nomeArquivo,
                nomeProdutoSugerido: '',
                origem: 'arquivo' as const,
                planilha,
              },
            ]
          : [];

    setStashFichasPausadas({
      itensLote: itensParaGuardar,
      cardsFicha,
      mapeamento,
      cabecalhosLote:
        cabecalhosLote.length > 0 ? cabecalhosLote : (planilha?.cabecalhos ?? []),
      correcoes,
      catalogosDetectados,
    });
    setEstado(estadoInicial());
    setModoLoteFichas(false);
    setItensLote([]);
    setCardsFicha([]);
    setLinhasOrfasFicha([]);
    setDescartesFicha([]);
    setResumoLote(null);
    setCabecalhosLote([]);
    setCatalogosDetectados([]);
    setFaseOrientacaoFichas('idle');
    setSugestaoOrientacaoEscolha(null);
    setMensagemAnaliseLote('');
    setCorrecoes([]);
    setStatsCorrecoes(null);
    setRascunhoCategorias([]);
    setRascunhoClassificacaoInteligente([]);
    setOcultarClassificacao(false);
    setOcultarClassificacaoInteligente(false);
    setFaseEmbalagem('idle');
    setPendingUpload(null);
    if (inputRef.current) inputRef.current.value = '';
    toast.message(
      'Suas fichas ficam guardadas. Importe a lista de ingredientes e depois voltamos à revisão.',
    );
  };

  const retomarFichasAposIngredientes = async () => {
    const stash = stashFichasPausadas;
    if (!stash || stash.itensLote.length === 0) return;

    const refreshed = await refetchInsumos();
    const lista = refreshed.data ?? insumos;
    const insumosCtx = lista.map((i) => ({
      id: i.id,
      nome: nomeFormularioInsumo(i.nome),
      categoria: (isEmbalagemInsumo(i) ? 'embalagem' : 'ingrediente') as
        | 'ingrediente'
        | 'embalagem',
      version: i.version ?? null,
      unidade_base: i.unidade_base,
    }));

    const resolvido = resolverMapeamentoParaRetomadaFichas(stash);
    const { cards, linhasOrfas, descartes } = construirFichasLote(
      stash.itensLote,
      {
        produtos: produtosExistentes,
        insumos: insumosCtx,
        mapeamento: resolvido.mapeamento,
      },
      stash.cardsFicha,
    );

    homologLog('5c. retomarFichasAposIngredientes → RevisaoFichasLote', {
      qtdStash: stash.itensLote.length,
      nomesStash: stash.itensLote.map((i) => i.nomeAba ?? i.nomeArquivo),
      qtdCards: cards.length,
      nomesCards: cards.map((c) => c.nomeProduto),
      qtdOrfas: linhasOrfas.length,
      qtdDescartes: descartes?.length ?? 0,
      etapa: resolvido.mapeamentoJaExistia ? 'previsualizacao' : 'mapeamento',
      mapeamentoJaExistia: resolvido.mapeamentoJaExistia,
    });

    setItensLote(stash.itensLote);
    setCardsFicha(cards);
    setLinhasOrfasFicha(linhasOrfas);
    setDescartesFicha(descartes ?? []);
    setCabecalhosLote(resolvido.cabecalhosLote);
    setCorrecoes(stash.correcoes);
    setCatalogosDetectados(stash.catalogosDetectados);
    setModoLoteFichas(true);
    setFaseOrientacaoFichas('dispensada');
    setStashFichasPausadas(null);
    setResumoLote(null);
    // Com mapeamento já preenchido (pausa clássica), vai direto à revisão com rematch.
    // Com stash do arquivo misto (mapeamento vazio), entra no mapeamento homologado
    // e o rematch já fica aplicado nos cards para quando avançar.
    setEstado({
      ...estadoInicial(),
      etapa: resolvido.mapeamentoJaExistia ? 'previsualizacao' : 'mapeamento',
      tipoId: 'fichas',
      mapeamento: resolvido.mapeamento,
      mensagemMapeamento: resolvido.mensagemAssistente,
      planilha: stash.itensLote[0]?.planilha ?? null,
    });
    toast.success('Voltamos às suas fichas. Os ingredientes novos já foram considerados.');
  };

  /** Sai do resumo intermediário sem descartar as fichas guardadas do mesmo arquivo. */
  const continuarDepoisMantendoStashFichas = () => {
    setEstado(estadoInicial());
    setModoLoteFichas(false);
    setItensLote([]);
    setCardsFicha([]);
    setLinhasOrfasFicha([]);
    setDescartesFicha([]);
    setResumoLote(null);
    setCabecalhosLote([]);
    setCorrecoes([]);
    setStatsCorrecoes(null);
    setMensagemAnaliseLote('');
    setFaseOrientacaoFichas('idle');
    setSugestaoOrientacaoEscolha(null);
    setFaseEmbalagem('idle');
    setPendingUpload(null);
    if (inputRef.current) inputRef.current.value = '';
    toast.message(
      'Suas fichas técnicas continuam guardadas. Quando quiser, volte e continue a importação.',
    );
  };

  const atualizarLinha = (indice: number, patch: Partial<LinhaPreVisualizacao<unknown>>) => {
    setEstado((s) => ({
      ...s,
      linhas: s.linhas.map((l) => (l.indice === indice ? { ...l, ...patch } : l)),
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

  const validosCount = useMemo(() => {
    return linhas.filter((l) => {
      if (tipoId === 'insumos') {
        return l.status === 'ok' && !!l.preparadoNaImportacao;
      }
      if (l.status === 'ok') return true;
      if (tipoId === 'fichas') return false;
      if (l.status === 'duplicado') {
        return l.decisaoDuplicado === 'atualizar' || l.decisaoDuplicado === 'criar-novo';
      }
      return false;
    }).length;
  }, [linhas, tipoId]);

  const prepararCount = useMemo(() => {
    if (tipoId === 'fichas') {
      return linhas.filter((l) =>
        linhaFichaPodePreparar(l as LinhaPreVisualizacao<RegistroFichaImportacao>),
      ).length;
    }
    if (tipoId === 'insumos') {
      return linhas.filter((l) =>
        linhaInsumoPodePreparar(l as LinhaPreVisualizacao<RegistroInsumoImportacao>),
      ).length;
    }
    return 0;
  }, [linhas, tipoId]);

  const duplicadosCount = useMemo(
    () => linhas.filter((l) => l.status === 'duplicado').length,
    [linhas],
  );

  const executarPreparacaoFichas = async () => {
    if (prepararCount === 0) {
      toast.error('Marque as ações de criação/vínculo antes de preparar.');
      return;
    }
    setPreparando(true);
    try {
      const { linhas: atualizadas, resumo } = await prepararImportacaoFichas({
        linhas: linhas as LinhaPreVisualizacao<RegistroFichaImportacao>[],
        persistencia: contextoMotor.persistenciaFichas,
        onProgresso: (atual, total) => {
          setEstado((s) => ({
            ...s,
            progresso: Math.round((atual / total) * 100),
          }));
        },
      });
      setEstado((s) => ({ ...s, linhas: atualizadas as LinhaPreVisualizacao<unknown>[] }));
      invalidarCaches();
      if (resumo.erros.length > 0) {
        toast.error(
          `${resumo.erros.length} item(ns) não puderam ser preparados. Revise e tente de novo.`,
        );
      } else {
        toast.success(
          `Preparação concluída: ${resumo.produtosCriados} produto(s) e ${resumo.insumosCriados} ingrediente(s) criados.`,
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Não foi possível preparar a importação.',
      );
    } finally {
      setPreparando(false);
    }
  };

  const executarPreparacaoInsumos = async () => {
    if (prepararCount === 0) {
      toast.error('Não há ingredientes válidos para preparar.');
      return;
    }
    setPreparando(true);
    try {
      const { linhas: atualizadas, resumo } = await prepararImportacaoInsumos({
        linhas: linhas as LinhaPreVisualizacao<RegistroInsumoImportacao>[],
        persistencia: contextoMotor.persistenciaInsumos,
        onProgresso: (atual, total) => {
          setEstado((s) => ({
            ...s,
            progresso: Math.round((atual / total) * 100),
          }));
        },
      });
      setEstado((s) => ({ ...s, linhas: atualizadas as LinhaPreVisualizacao<unknown>[] }));
      invalidarCaches();
      if (resumo.erros.length > 0) {
        const amostra = resumo.erros
          .slice(0, 3)
          .map((e) => `${e.nome}: ${e.mensagem}`)
          .join(' · ');
        const resto =
          resumo.erros.length > 3 ? ` (e mais ${resumo.erros.length - 3})` : '';
        toast.error(
          `${resumo.erros.length} item(ns) não puderam ser preparados. ${amostra}${resto}`,
        );
      } else {
        toast.success(
          `Preparação: ${resumo.criados} criado(s), ${resumo.atualizados} atualizado(s), ${resumo.reutilizados} reutilizado(s).`,
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Não foi possível preparar a importação.',
      );
    } finally {
      setPreparando(false);
    }
  };

  const executarPreparacao = async () => {
    if (tipoId === 'fichas') return executarPreparacaoFichas();
    if (tipoId === 'insumos') return executarPreparacaoInsumos();
  };

  const executarPreparacaoLote = async () => {
    setPreparando(true);
    try {
      const { cards, resumo } = await prepararImportacaoFichasLote({
        cards: cardsFicha,
        mapeamento,
        persistencia: contextoMotor.persistenciaFichas,
        onProgresso: (atual, total) => {
          setEstado((s) => ({
            ...s,
            progresso: Math.round((atual / total) * 100),
          }));
        },
      });
      setCardsFicha(cards);
      invalidarCaches();
      if (resumo.erros.length > 0) {
        toast.error(
          `${resumo.erros.length} ficha(s) com erro na preparação. Revise e tente de novo.`,
        );
      } else {
        toast.success(
          `Preparação concluída: ${resumo.produtosCriados} produto(s) e ${resumo.insumosCriados} ingrediente(s). ${resumo.fichasPreparadas} ficha(s) pronta(s).`,
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Não foi possível preparar a importação em lote.',
      );
    } finally {
      setPreparando(false);
    }
  };

  const executarAcaoLoteNaRevisao = async (acao: AcaoLoteFichas) => {
    const { cards, resumo } = await executarAcaoLoteFichas({
      cards: cardsFicha,
      acao,
      mapeamento,
      insumosExistentes,
      persistencia: contextoMotor.persistenciaFichas,
    });
    setCardsFicha(cards);
    invalidarCaches();
    if (resumo.erros.length > 0) {
      toast.error(
        `${resumo.erros.length} item(ns) com erro. Os demais foram aplicados.`,
      );
    } else if (acao.tipo === 'ignorar-todos-insumos-ausentes') {
      toast.success('Ingredientes ausentes marcados como ignorados.');
    } else {
      const partes: string[] = [];
      if (resumo.produtosCriados > 0) {
        partes.push(`${resumo.produtosCriados} produto(s) criado(s)`);
      }
      if (resumo.insumosCriados > 0) {
        partes.push(`${resumo.insumosCriados} ingrediente(s) criado(s)`);
      }
      if (resumo.insumosReutilizados > 0) {
        partes.push(`${resumo.insumosReutilizados} reutilizado(s)`);
      }
      toast.success(
        partes.length > 0 ? partes.join(', ') : 'Ação em lote concluída.',
      );
    }
  };

  const executarImportacao = async () => {
    if (!tipoId || validosCount === 0) {
      toast.error('Não há registros válidos para importar.');
      return;
    }
    const adapter = obterAdapterImportacao(tipoId);
    if (!adapter) return;

    setEstado((s) => ({ ...s, etapa: 'importando', importando: true, progresso: 0 }));
    try {
      const { resumo: resultado } = await adapter.executar({
        linhas: linhas as never,
        contexto: contextoMotor,
        onProgresso: (atual, total) => {
          setEstado((s) => ({
            ...s,
            progresso: Math.round((atual / total) * 100),
          }));
        },
      });
      setEstado((s) => ({
        ...s,
        resumo: {
          ...resultado,
          correcoesAutomaticas: statsCorrecoes ?? undefined,
        },
        etapa: 'resumo',
        importando: false,
        progresso: 100,
      }));
      invalidarCaches();

      const temStash = Boolean(stashFichasPausadas && stashFichasPausadas.itensLote.length > 0);
      const mostraTransicao = deveMostrarTransicaoInsumosParaFichas(stashFichasPausadas);
      const mostraFinal = deveMostrarResumoFinalImportacao(stashFichasPausadas);

      homologLog('6. Após concluir ingredientes (executarImportacao → resumo)', {
        tipoId,
        modoLoteFichas,
        stashExiste: Boolean(stashFichasPausadas),
        qtdFichasNoStash: stashFichasPausadas?.itensLote.length ?? 0,
        nomesNoStash: stashFichasPausadas?.itensLote.map((i) => i.nomeAba) ?? [],
        ondeArmazenadas: 'estado React local: stashFichasPausadas',
        mostraTransicaoParaFichas: mostraTransicao,
        mostraResumoFinal: mostraFinal,
      });

      if (tipoId === 'insumos' && mostraFinal) {
        homologWarn('7. Finalizando Central — motivo', {
          motivo: !stashFichasPausadas
            ? 'stashFichasPausadas == null (nunca foi criado — fluxo unitário sem misto)'
            : stashFichasPausadas.itensLote.length === 0
              ? 'stashFichasPausadas.itensLote.length == 0'
              : 'deveMostrarResumoFinalImportacao=true',
          condicaoUI:
            "etapa==='resumo' && resumo && !modoLoteFichas && deveMostrarResumoFinalImportacao(stash)",
          arquivoDecisao: 'CentralImportacao.tsx + orquestracaoJornadaMista.ts',
        });
      } else if (tipoId === 'insumos' && mostraTransicao) {
        homologLog('7. NÃO finaliza — transição para fichas disponível', {
          qtdFichas: stashFichasPausadas?.itensLote.length,
        });
      }

      toast.success(
        tipoId === 'insumos'
          ? mensagemToastPosImportacaoInsumos({
              temFichasPendentes: mostraTransicao,
            })
          : 'Importação concluída',
      );
    } catch (err) {
      setEstado((s) => ({ ...s, importando: false, etapa: 'previsualizacao' }));
      toast.error(
        err instanceof Error ? err.message : 'Não foi possível concluir a importação.',
      );
    }
  };

  const executarLoteFichas = async (apenasProntas: boolean) => {
    setEstado((s) => ({ ...s, etapa: 'importando', importando: true, progresso: 0 }));
    try {
      const resultado = await executarImportacaoFichasLote({
        cards: cardsFicha,
        mapeamento,
        apenasProntas,
        persistencia: contextoMotor.persistenciaFichas,
        onProgresso: (atual, total) => {
          setEstado((s) => ({
            ...s,
            progresso: Math.round((atual / total) * 100),
          }));
        },
      });
      setResumoLote({
        ...resultado,
        correcoesAutomaticas: statsCorrecoes ?? undefined,
      });
      setEstado((s) => ({
        ...s,
        etapa: 'resumo',
        importando: false,
        progresso: 100,
      }));
      invalidarCaches();
      toast.success('Importação em lote concluída');
    } catch (err) {
      setEstado((s) => ({ ...s, importando: false, etapa: 'previsualizacao' }));
      toast.error(
        err instanceof Error ? err.message : 'Não foi possível concluir a importação em lote.',
      );
    }
  };

  const revisaoLoteFichasAtiva = deveExibirRevisaoFichasLote({
    modoLoteFichas,
    tipoId,
    qtdItensLote: itensLote.length,
    fluxoLoteElegivel: itensLote.length > 0 && deveUsarFluxoFichasLote(itensLote),
  });

  const adapterAtual = tipoId ? obterAdapterImportacao(tipoId) : undefined;
  const camposDestino = modoLoteFichas
    ? DEFINICAO_IMPORTACAO_FICHAS_LOTE.campos
    : (adapterAtual?.definicao.campos ?? []);
  const cabecalhosMapeamento = modoLoteFichas
    ? cabecalhosLote
    : (planilha?.cabecalhos ?? []);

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
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        titulo="Central de Importação"
        descricao="Importe suas planilhas e deixe o CustoCerto organizar os dados para você."
      />

      <Card className="bg-card">
        <CardContent className="pt-6 space-y-4">
          {faseGuia === 'idle' || etapa !== 'arquivo' ? (
            <IndicadorEtapasImportacao etapaAtual={etapa} />
          ) : null}

          {checklistSessao && etapa === 'arquivo' && faseGuia === 'idle' && faseEmbalagem === 'idle' && fasePlanilhaMista === 'idle' ? (
            <ChecklistSessaoImportacao
              checklist={checklistSessao}
              onResolver={onResolverPendenciaSessao}
              onFinalizar={finalizarSessaoImportacao}
            />
          ) : null}

          {etapa === 'arquivo' &&
          faseGuia === 'intro' &&
          faseEmbalagem === 'idle' &&
          fasePlanilhaMista === 'idle' ? (
            <AssistenteImportacaoGuiado
              onConcluir={() => {
                marcarAssistenteImportacaoGuiadoConcluido(tenantId);
                setFaseGuia('idle');
              }}
              onPular={() => {
                marcarAssistenteImportacaoGuiadoConcluido(tenantId);
                setFaseGuia('idle');
              }}
            />
          ) : null}

          {etapa === 'arquivo' &&
          (fasePlanilhaMista === 'confirmacao' || fasePlanilhaMista === 'ambiguo') &&
          analiseWorkbookMisto ? (
            <ConfirmacaoPlanilhaEntendida
              analise={analiseWorkbookMisto}
              modoAmbiguo={fasePlanilhaMista === 'ambiguo'}
              onContinuar={
                fasePlanilhaMista === 'ambiguo'
                  ? continuarFichasSemBaseDoArquivo
                  : () => iniciarImportacaoCatalogoDoArquivo()
              }
              onConfirmarCandidato={(indice) => {
                const escolhido = analiseWorkbookMisto.catalogos[indice];
                if (!escolhido) return;
                iniciarImportacaoCatalogoDoArquivo([escolhido]);
              }}
            />
          ) : null}

          {etapa === 'arquivo' && faseEmbalagem === 'pergunta' ? (
            <PerguntaEmbalagensImportacao
              temPalavrasSalvas={palavrasEmbalagemSalvas.length > 0}
              onSim={responderEmbalagensSim}
              onNao={responderEmbalagensNao}
              onCancelar={resetar}
            />
          ) : null}

          {etapa === 'arquivo' &&
          faseEmbalagem === 'idle' &&
          faseGuia === 'idle' &&
          fasePlanilhaMista === 'idle' ? (
            <div className="space-y-4">
              {stashFichasPausadas ? (
                <div className="rounded-lg border border-dashed bg-muted/20 px-4 py-3 space-y-2">
                  <p className="text-sm font-medium text-foreground">
                    Suas fichas técnicas estão guardadas
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Importe agora a lista de ingredientes (com preço e tamanho da embalagem). Depois
                    voltamos automaticamente à revisão das fichas — sem precisar reenviar as
                    receitas.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void retomarFichasAposIngredientes()}
                    >
                      Voltar às fichas sem importar
                    </Button>
                  </div>
                </div>
              ) : null}
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-foreground">{MENSAGEM_INICIAL_TITULO}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {MENSAGEM_INICIAL_DESCRICAO}
                </p>
              </div>
              <AssistenteImportacao mensagem={MENSAGENS_ASSISTENTE_ETAPA.arquivo} />
              {produtos.length > 0 ? (
                <PrepareSuaPrecificacao
                  progresso={progressoPreparacaoPrecificacao}
                  adiados={adiadosConfigPreparacao}
                  recemImportado={false}
                  onConfigurar={abrirConfigPreparacao}
                />
              ) : null}
              <SecaoModeloOficialImportacao />

              <div
                className={cn(
                  'flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center',
                  'bg-muted/20 hover:bg-muted/30 transition-colors',
                )}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleArquivos(e.dataTransfer.files);
                }}
              >
                <FileSpreadsheet className="text-muted-foreground" size={40} />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">Arraste suas planilhas aqui</p>
                  <p className="text-xs text-muted-foreground">
                    Vários arquivos, Excel com várias abas ou ZIP (.xlsx / .csv / .zip)
                  </p>
                </div>
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept=".xlsx,.csv,.zip,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/zip"
                  className="hidden"
                  onChange={(e) => void handleArquivos(e.target.files)}
                />
                <Button type="button" onClick={() => inputRef.current?.click()}>
                  <Upload size={16} className="mr-2" />
                  Selecionar arquivos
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

          {etapa === 'analise' && faseOrientacaoFichas === 'sugerir' ? (
            <OrientacaoIngredientesAntesFichas
              sugestao={sugestaoOrientacaoEscolha ?? sugestaoImportarIngredientes}
              catalogoDetectado={catalogoSugerido}
              onImportarIngredientesPrimeiro={pausarFichasParaImportarIngredientes}
              onContinuarComFichas={continuarComFichasMesmoAssim}
            />
          ) : null}

          {etapa === 'analise' && modoLoteFichas && faseOrientacaoFichas !== 'sugerir' ? (
            <div className="space-y-4">
              <AssistenteImportacao mensagem={MENSAGENS_ASSISTENTE_ETAPA.analise} />
              {sessaoEmbalagens.ativa ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-sm">
                  <p className="text-muted-foreground">
                    Utilizando as configurações de embalagens já cadastradas para sua empresa.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setModalPalavrasEmbalagemAberto(true)}
                  >
                    Editar palavras de identificação
                  </Button>
                </div>
              ) : null}
              <ConquistasImportacao
                titulo="O que já encontrei"
                itens={[
                  {
                    id: 'planilhas',
                    texto: `${itensLote.length} ${itensLote.length === 1 ? 'planilha/aba com dados' : 'planilhas/abas com dados'}`,
                  },
                  {
                    id: 'linhas',
                    texto: `${itensLote.reduce((acc, i) => acc + i.planilha.linhas.length, 0)} linhas identificadas`,
                  },
                ]}
              />
              <p className="text-xs text-muted-foreground">
                Cada produto distinto na coluna Produto vira uma ficha técnica.
              </p>
              <div className="flex flex-wrap gap-2 justify-end">
                <Button type="button" variant="outline" onClick={resetar}>
                  Cancelar
                </Button>
                <Button type="button" onClick={() => confirmarTipoEAvancar('fichas')}>
                  Continuar para mapeamento
                </Button>
              </div>
            </div>
          ) : null}

          {etapa === 'analise' &&
          analise &&
          !modoLoteFichas &&
          faseOrientacaoFichas !== 'sugerir' ? (
            <div className="space-y-4">
              <AssistenteImportacao mensagem={MENSAGENS_ASSISTENTE_ETAPA.analise} />
              {sessaoEmbalagens.ativa ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-sm">
                  <p className="text-muted-foreground">
                    Utilizando as configurações de embalagens já cadastradas para sua empresa.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setModalPalavrasEmbalagemAberto(true)}
                  >
                    Editar palavras de identificação
                  </Button>
                </div>
              ) : null}

              {analise.detalhes.length > 0 ? (
                <ConquistasImportacao
                  titulo="O que já encontrei"
                  itens={analise.detalhes.map((d, idx) => ({ id: `d-${idx}`, texto: d }))}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Arquivo: <span className="font-medium text-foreground">{planilha?.nomeArquivo}</span>
                  {' · '}
                  {planilha?.linhas.length ?? 0} linhas
                </p>
              )}

              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">
                  {analise.precisaConfirmacao
                    ? 'O que deseja importar?'
                    : 'Confirme o tipo identificado:'}
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {analise.candidatos.map((c) => (
                    <button
                      key={c.tipoId}
                      type="button"
                      onClick={() => setEstado((s) => ({ ...s, tipoId: c.tipoId }))}
                      className={cn(
                        'rounded-lg border px-4 py-3 text-left transition-colors',
                        tipoId === c.tipoId
                          ? 'border-primary bg-primary/5'
                          : 'hover:bg-muted/40',
                      )}
                    >
                      <p className="text-sm font-medium text-foreground">{c.titulo}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Confiança: {c.score}%
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 justify-end">
                <Button type="button" variant="outline" onClick={resetar}>
                  Cancelar
                </Button>
                <Button
                  type="button"
                  disabled={!tipoId}
                  onClick={() => tipoId && confirmarTipoEAvancar(tipoId)}
                >
                  Continuar
                </Button>
              </div>
            </div>
          ) : null}

          {etapa === 'mapeamento' && (planilha || modoLoteFichas) && (adapterAtual || modoLoteFichas) ? (
            <div className="space-y-4">
              <AssistenteImportacao mensagem={MENSAGENS_ASSISTENTE_ETAPA.mapeamento} />
              {mensagemMapeamento ? (
                <p className="text-xs text-muted-foreground">{mensagemMapeamento}</p>
              ) : null}
              <p className="text-sm text-muted-foreground">
                Importando:{' '}
                <span className="font-medium text-foreground">
                  {modoLoteFichas
                    ? `Fichas Técnicas (${itensLote.length})`
                    : adapterAtual?.definicao.titulo}
                </span>
                {planilha && !modoLoteFichas ? (
                  <>
                    {' · '}
                    Arquivo:{' '}
                    <span className="font-medium text-foreground">{planilha.nomeArquivo}</span>
                  </>
                ) : null}
              </p>

              <div className="overflow-hidden rounded-lg border">
                <div className="grid grid-cols-[1fr_auto_1fr] gap-2 border-b bg-muted/30 px-4 py-2 text-xs font-medium text-muted-foreground">
                  <span>Coluna da planilha</span>
                  <span />
                  <span>Campo do CustoCerto</span>
                </div>
                <div className="divide-y">
                  {cabecalhosMapeamento.map((coluna) => (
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

              <div className="flex flex-wrap gap-2 justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEstado((s) => ({ ...s, etapa: 'analise' }))}
                >
                  Voltar
                </Button>
                <Button type="button" onClick={irParaCorrecoesOuRevisao}>
                  Continuar
                </Button>
              </div>
            </div>
          ) : null}

          {etapa === 'correcoes' ? (
            <CorrecoesInteligentesEtapa
              correcoes={correcoes}
              mapeamento={mapeamento}
              fontesPlanilha={
                modoLoteFichas
                  ? itensLote.map((item) => ({
                      origemItemId: item.id,
                      linhas: item.planilha.linhas,
                    }))
                  : planilha
                    ? [{ linhas: planilha.linhas }]
                    : []
              }
              onAceitar={(id) => setCorrecoes((c) => aceitarCorrecao(c, id))}
              onRestaurar={(id) => setCorrecoes((c) => restaurarCorrecao(c, id))}
              onEscolherUnidade={(id, unidade) =>
                setCorrecoes((c) => escolherUnidadeCorrecao(c, id, unidade))
              }
              onVoltar={() => setEstado((s) => ({ ...s, etapa: 'mapeamento' }))}
              onContinuar={confirmarCorrecoesEAvancar}
              podeContinuar={!correcoesImpedemAvanco(correcoes)}
            />
          ) : null}

          {etapa === 'previsualizacao' &&
          revisaoLoteFichasAtiva &&
          faseOrientacaoFichas === 'sugerir' ? (
            <OrientacaoIngredientesAntesFichas
              sugestao={sugestaoImportarIngredientes}
              catalogoDetectado={catalogoSugerido}
              onImportarIngredientesPrimeiro={pausarFichasParaImportarIngredientes}
              onContinuarComFichas={continuarComFichasMesmoAssim}
            />
          ) : null}

          {etapa === 'previsualizacao' &&
          revisaoLoteFichasAtiva &&
          faseOrientacaoFichas !== 'sugerir' ? (
            <RevisaoFichasLote
              cards={cardsFicha}
              linhasOrfas={linhasOrfasFicha}
              descartes={descartesFicha}
              mapeamento={mapeamento}
              onCardsChange={setCardsFicha}
              insumosExistentes={insumosExistentes}
              produtosExistentes={produtosExistentes}
              insumosCompraPorId={insumosCompraPorId}
              onVoltar={voltarDaRevisao}
              onConfirmarAcaoLote={executarAcaoLoteNaRevisao}
              onPrepararImportacao={() => void executarPreparacaoLote()}
              onImportarProntas={() => void executarLoteFichas(true)}
              preparando={preparando}
              onCriarInsumo={async (input) => {
                const criado = await contextoMotor.persistenciaFichas.criarInsumo(input);
                await refetchInsumos();
                return criado;
              }}
            />
          ) : null}

          {etapa === 'previsualizacao' && !revisaoLoteFichasAtiva ? (
            <div className="space-y-4">
              <AssistenteImportacao
                mensagem={MENSAGENS_ASSISTENTE_ETAPA.revisao}
                semantico={
                  (tipoId === 'fichas' || tipoId === 'insumos') && prepararCount > 0
                    ? 'attention'
                    : duplicadosCount > 0
                      ? 'attention'
                      : 'positive'
                }
              />

              {tipoId === 'produtos' &&
              rascunhoCategorias.some((i) => i.categoria == null) ? (
                <AjudaClassificacaoProduto />
              ) : null}

              {tipoId === 'produtos' &&
              !ocultarClassificacao &&
              rascunhoCategorias.some((i) => i.categoria == null) ? (
                <ClassificacaoCategoriaLote
                  titulo="Pendência de categoria"
                  itens={rascunhoCategorias}
                  onChange={aplicarRascunhoCategoriasNasLinhas}
                  onContinuarDepois={() => setOcultarClassificacao(true)}
                />
              ) : null}

              {tipoId === 'insumos' ? (
                <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
                  {(() => {
                    const { prontas, pendentes } = contarPendenciasCompraInsumos(
                      linhas as LinhaPreVisualizacao<RegistroInsumoImportacao>[],
                    );
                    return (
                      <p>
                        <span className="font-medium text-foreground">{prontas}</span> ingrediente
                        {prontas === 1 ? '' : 's'} pronto
                        {prontas === 1 ? '' : 's'}
                        {pendentes > 0 ? (
                          <>
                            {' · '}
                            <span className="font-medium text-attention-surface-foreground">
                              {pendentes}
                            </span>{' '}
                            ainda {pendentes === 1 ? 'precisa' : 'precisam'} de correção
                          </>
                        ) : null}
                      </p>
                    );
                  })()}
                </div>
              ) : null}

              {duplicadosCount > 0 && tipoId !== 'fichas' ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 p-3">
                  <p className="text-sm text-muted-foreground">Aplicar a todos os duplicados:</p>
                  <Button type="button" size="sm" variant="outline" onClick={() => aplicarDecisaoTodosDuplicados('atualizar')}>
                    Reutilizar
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => aplicarDecisaoTodosDuplicados('ignorar')}>
                    Ignorar
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => aplicarDecisaoTodosDuplicados('criar-novo')}>
                    Criar novos
                  </Button>
                </div>
              ) : null}

              <div className="overflow-x-auto rounded-lg border max-h-[420px]">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="sticky top-0 bg-muted/30">
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="px-3 py-2 font-medium">Registro</th>
                      <th className="px-3 py-2 font-medium">Detalhes</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {linhas.map((linha) => (
                      <tr key={linha.indice} className="border-b last:border-0 align-top">
                        <td className="px-3 py-2">
                          <LinhaNome linha={linha} tipoId={tipoId} />
                          {tipoId === 'insumos' && linha.registro ? (
                            <>
                              {(linha.registro as RegistroInsumoImportacao).categoriaAmbigua ? (
                                <div className="mt-2 space-y-1.5 rounded-md border border-attention-surface-foreground/30 bg-attention-surface/10 px-2.5 py-2">
                                  <p className="text-xs font-medium text-foreground">
                                    Não conseguimos determinar se este item é um ingrediente ou uma
                                    embalagem.
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {(linha.registro as RegistroInsumoImportacao).nome}
                                  </p>
                                  <RadioGroup
                                    className="gap-1.5"
                                    value={(linha.registro as RegistroInsumoImportacao).categoria}
                                    onValueChange={(v) => {
                                      const cat = v as 'ingrediente' | 'embalagem';
                                      atualizarLinha(linha.indice, {
                                        registro: {
                                          ...(linha.registro as RegistroInsumoImportacao),
                                          categoria: cat,
                                          categoriaAmbigua: false,
                                          unidade:
                                            cat === 'embalagem'
                                              ? 'unidade'
                                              : (linha.registro as RegistroInsumoImportacao)
                                                  .unidade,
                                        },
                                        status:
                                          linha.status === 'campo-faltando' ||
                                          linha.avisos.some((a) =>
                                            a.mensagem.toLowerCase().includes('ingrediente ou uma embalagem'),
                                          )
                                            ? ((linha.registro as RegistroInsumoImportacao).preco >
                                                0 &&
                                              (linha.registro as RegistroInsumoImportacao)
                                                .quantidade > 0
                                                ? 'ok'
                                                : linha.status)
                                            : linha.status,
                                        avisos: linha.avisos.filter(
                                          (a) =>
                                            !a.mensagem
                                              .toLowerCase()
                                              .includes('ingrediente ou uma embalagem'),
                                        ),
                                        preparadoNaImportacao: false,
                                      });
                                    }}
                                  >
                                    <div className="flex items-center gap-2">
                                      <RadioGroupItem
                                        value="ingrediente"
                                        id={`cat-ing-${linha.indice}`}
                                      />
                                      <Label
                                        htmlFor={`cat-ing-${linha.indice}`}
                                        className="text-xs font-normal"
                                      >
                                        Ingrediente
                                      </Label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <RadioGroupItem
                                        value="embalagem"
                                        id={`cat-emb-${linha.indice}`}
                                      />
                                      <Label
                                        htmlFor={`cat-emb-${linha.indice}`}
                                        className="text-xs font-normal"
                                      >
                                        Embalagem
                                      </Label>
                                    </div>
                                  </RadioGroup>
                                </div>
                              ) : null}
                              <CorrecaoCompraInsumoRevisao
                                linha={linha as LinhaPreVisualizacao<RegistroInsumoImportacao>}
                                onAtualizar={(atualizada) => {
                                  setEstado((s) => ({
                                    ...s,
                                    linhas: s.linhas.map((l) =>
                                      l.indice === atualizada.indice
                                        ? (atualizada as LinhaPreVisualizacao<unknown>)
                                        : l,
                                    ),
                                  }));
                                }}
                              />
                            </>
                          ) : null}
                          {linha.status === 'duplicado' ? (
                            <RadioGroup
                              className="mt-2 gap-1.5"
                              value={linha.decisaoDuplicado ?? 'ignorar'}
                              onValueChange={(v) =>
                                atualizarLinha(linha.indice, {
                                  decisaoDuplicado: v as DecisaoDuplicado,
                                })
                              }
                            >
                              {(
                                [
                                  ['atualizar', '✓ Reutilizar'],
                                  ['ignorar', 'Ignorar'],
                                  ['criar-novo', 'Criar novo'],
                                ] as const
                              ).map(([valor, rotulo]) => (
                                <div key={valor} className="flex items-center gap-2">
                                  <RadioGroupItem value={valor} id={`dup-${linha.indice}-${valor}`} />
                                  <Label htmlFor={`dup-${linha.indice}-${valor}`} className="text-xs font-normal">
                                    {rotulo}
                                  </Label>
                                </div>
                              ))}
                            </RadioGroup>
                          ) : null}
                          {linha.produtoAusenteNome ? (
                            <div className="mt-2 space-y-1">
                              <p className="text-xs text-attention-surface-foreground">
                                {linha.duplicadoNomeExistente
                                  ? `Produto semelhante encontrado: "${linha.duplicadoNomeExistente}".`
                                  : 'O produto ainda não está cadastrado — será criado automaticamente.'}
                              </p>
                              <RadioGroup
                                className="gap-1.5"
                                value={
                                  linha.decisaoProdutoAusente ??
                                  (linha.duplicadoNomeExistente ? '' : 'criar')
                                }
                                onValueChange={(v) =>
                                  atualizarLinha(linha.indice, {
                                    decisaoProdutoAusente: v as DecisaoProdutoAusente,
                                  })
                                }
                              >
                                <div className="flex items-center gap-2">
                                  <RadioGroupItem value="criar" id={`prod-criar-${linha.indice}`} />
                                  <Label htmlFor={`prod-criar-${linha.indice}`} className="text-xs font-normal">
                                    Criar novo produto
                                  </Label>
                                </div>
                                {linha.duplicadoIdExistente ? (
                                  <div className="flex items-center gap-2">
                                    <RadioGroupItem
                                      value="selecionar"
                                      id={`prod-sel-${linha.indice}`}
                                    />
                                    <Label
                                      htmlFor={`prod-sel-${linha.indice}`}
                                      className="text-xs font-normal"
                                    >
                                      Utilizar produto existente
                                    </Label>
                                  </div>
                                ) : null}
                                <div className="flex items-center gap-2">
                                  <RadioGroupItem value="ignorar" id={`prod-ign-${linha.indice}`} />
                                  <Label htmlFor={`prod-ign-${linha.indice}`} className="text-xs font-normal">
                                    Ignorar linha
                                  </Label>
                                </div>
                              </RadioGroup>
                            </div>
                          ) : null}
                          {linha.insumoAusenteNome ? (
                            <div className="mt-2 space-y-1">
                              <p className="text-xs text-attention-surface-foreground">
                                {linha.insumoAusenteNome} — não encontrado.
                              </p>
                              <RadioGroup
                                className="gap-1.5"
                                value={linha.decisaoInsumoAusente ?? 'criar'}
                                onValueChange={(v) =>
                                  atualizarLinha(linha.indice, {
                                    decisaoInsumoAusente: v as DecisaoInsumoAusente,
                                  })
                                }
                              >
                                <div className="flex items-center gap-2">
                                  <RadioGroupItem value="criar" id={`ins-criar-${linha.indice}`} />
                                  <Label htmlFor={`ins-criar-${linha.indice}`} className="text-xs font-normal">
                                    Criar ingrediente
                                  </Label>
                                </div>
                                <div className="flex items-center gap-2">
                                  <RadioGroupItem value="selecionar" id={`ins-sel-${linha.indice}`} />
                                  <Label htmlFor={`ins-sel-${linha.indice}`} className="text-xs font-normal">
                                    Selecionar existente
                                  </Label>
                                </div>
                                <div className="flex items-center gap-2">
                                  <RadioGroupItem value="ignorar" id={`ins-ign-${linha.indice}`} />
                                  <Label htmlFor={`ins-ign-${linha.indice}`} className="text-xs font-normal">
                                    Ignorar
                                  </Label>
                                </div>
                              </RadioGroup>
                              {linha.decisaoInsumoAusente === 'selecionar' ? (
                                <Select
                                  value={linha.insumoSelecionadoId ?? ''}
                                  onValueChange={(v) =>
                                    atualizarLinha(linha.indice, { insumoSelecionadoId: v })
                                  }
                                >
                                  <SelectTrigger className="mt-1 h-8 text-xs">
                                    <SelectValue placeholder="Escolha o ingrediente" />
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
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2">
                          <LinhaDetalhes linha={linha} tipoId={tipoId} />
                        </td>
                        <td className={cn('px-3 py-2 text-xs font-medium', classeStatus(linha.status, linha))}>
                          {linha.status === 'ok' && !linha.avisos.length ? '✓ ' : ''}
                          {rotuloStatus(linha.status, linha.decisaoDuplicado, linha)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap gap-2 justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={preparando}
                  onClick={voltarDaRevisao}
                >
                  Voltar
                </Button>
                <div className="flex flex-wrap gap-2">
                  {tipoId === 'fichas' || tipoId === 'insumos' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={prepararCount === 0 || preparando}
                      onClick={() => void executarPreparacao()}
                    >
                      {preparando ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Preparando…
                        </>
                      ) : (
                        `Preparar importação${prepararCount > 0 ? ` (${prepararCount})` : ''}`
                      )}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    disabled={validosCount === 0 || preparando}
                    onClick={() => void executarImportacao()}
                  >
                    Importar {validosCount > 0 ? `(${validosCount})` : ''}
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          {etapa === 'importando' ? (
            <div className="space-y-4 py-10 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium text-foreground">
                {modoLoteFichas
                  ? `Importando suas fichas técnicas…`
                  : 'Importando seus dados…'}
              </p>
              <div className="mx-auto max-w-sm space-y-2">
                <Progress value={progresso} className="h-2" />
                <p className="text-xs text-muted-foreground">{progresso}%</p>
              </div>
            </div>
          ) : null}

          {etapa === 'resumo' && resumoLote && modoLoteFichas ? (
            <div className="space-y-4">
              <AssistenteImportacao
                semantico="positive"
                mensagem={MENSAGENS_ASSISTENTE_ETAPA.resumo}
              />
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 text-positive-surface-foreground" size={22} />
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-foreground">
                    Importação concluída. Agora vamos preparar sua precificação.
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {resumoLote.fichasImportadas > 0
                      ? 'Seus produtos e fichas já estão no CustoCerto. Complete os passos abaixo para calcular seus preços corretamente.'
                      : 'Nenhuma ficha foi importada nesta rodada. Você ainda pode preparar a precificação com o que já existe no sistema.'}
                  </p>
                </div>
              </div>
              <ConquistasImportacao
                titulo="Importamos"
                itens={[
                  ...(resumoLote.fichasImportadas > 0
                    ? [{ id: 'fichas', texto: `${resumoLote.fichasImportadas} fichas técnicas` }]
                    : []),
                  ...(resumoLote.ingredientesReutilizados > 0
                    ? [
                        {
                          id: 'reutilizados',
                          texto: `${resumoLote.ingredientesReutilizados} ingredientes reutilizados`,
                        },
                      ]
                    : []),
                  ...(resumoLote.produtosCriados > 0
                    ? [
                        {
                          id: 'produtos',
                          texto: `${resumoLote.produtosCriados} produtos organizados`,
                        },
                      ]
                    : []),
                  ...(() => {
                    const totalAuto =
                      (resumoLote.correcoesAutomaticas?.quantidadePorExtenso ?? 0) +
                      (resumoLote.correcoesAutomaticas?.unidadesNormalizadas ?? 0) +
                      (resumoLote.correcoesAutomaticas?.quantidadeUnidadeSeparadas ?? 0);
                    return totalAuto > 0
                      ? [{ id: 'auto', texto: `${totalAuto} correções automáticas` }]
                      : [];
                  })(),
                ]}
              />
              {checklistSessao ? (
                <ChecklistSessaoImportacao
                  checklist={checklistSessao}
                  onResolver={onResolverPendenciaSessao}
                  onFinalizar={finalizarSessaoImportacao}
                />
              ) : resumoLote.fichasImportadas > 0 ||
                resumoAssistentePosImportacao.pendencias.length > 0 ||
                resumoAssistentePosImportacao.recomendacoes.length > 0 ||
                (resumoAssistentePosImportacao.conquistas?.length ?? 0) > 0 ? (
                <GruposAssistentePosImportacao
                  dados={resumoAssistentePosImportacao}
                  conquistas={[
                    ...(resumoLote.fichasImportadas > 0
                      ? [
                          `${resumoLote.fichasImportadas} produto${resumoLote.fichasImportadas === 1 ? '' : 's'}/ficha${resumoLote.fichasImportadas === 1 ? '' : 's'} importado${resumoLote.fichasImportadas === 1 ? '' : 's'}.`,
                        ]
                      : []),
                    ...((resumoLote.fichasProntasParaPrecificar ?? 0) > 0
                      ? [
                          `${resumoLote.fichasProntasParaPrecificar} pronto${resumoLote.fichasProntasParaPrecificar === 1 ? '' : 's'} para precificar.`,
                        ]
                      : []),
                  ]}
                  onCta={(item) => {
                    if (item.ctaAcao === 'revisar-ingredientes' || item.ctaAcao === 'resolver-compra') {
                      navigate('/ingredientes');
                      return;
                    }
                    if (
                      item.ctaAcao === 'abrir-ficha' ||
                      item.ctaAcao === 'revisar-fichas' ||
                      item.ctaAcao === 'definir-tempo'
                    ) {
                      navigate('/fichas-tecnicas');
                      return;
                    }
                  }}
                />
              ) : null}
              {!ocultarClassificacaoInteligente &&
              rascunhoClassificacaoInteligente.length > 0 ? (
                <>
                  <ClassificacaoInteligenteProdutos
                    sugestoes={rascunhoClassificacaoInteligente}
                    onChange={setRascunhoClassificacaoInteligente}
                    onConfirmar={() => void confirmarClassificacaoInteligente()}
                    onContinuarDepois={() => setOcultarClassificacaoInteligente(true)}
                    salvando={salvandoClassificacaoInteligente}
                  />
                  <AjudaClassificacaoProduto />
                </>
              ) : null}
              <PrepareSuaPrecificacao
                progresso={progressoPreparacaoPrecificacao}
                adiados={adiadosConfigPreparacao}
                recemImportado
                onConfigurar={abrirConfigPreparacao}
              />
              <ProximosPassosImportacao />
              <ResumoPendenciasPrecificacao
                dados={resumoPendenciasPrecificacao}
                onResolverItem={(acao) => {
                  if (acao === 'compra') {
                    navigate('/ingredientes');
                    return;
                  }
                  if (acao === 'tempo' || acao === 'ingredientes') {
                    if (acao === 'tempo' && resumoPendenciasPrecificacao.precisamTempo > 0) {
                      setAssistenteTempoAberto(true);
                      return;
                    }
                    navigate('/fichas-tecnicas');
                  }
                }}
              />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { rotulo: 'Fichas analisadas', valor: resumoLote.fichasAnalisadas },
                  { rotulo: 'Importadas', valor: resumoLote.fichasImportadas },
                  { rotulo: 'Pendentes', valor: resumoLote.fichasPendentes },
                  { rotulo: 'Ingredientes reutilizados', valor: resumoLote.ingredientesReutilizados },
                  { rotulo: 'Ingredientes criados', valor: resumoLote.ingredientesCriados },
                  { rotulo: 'Ingredientes ignorados', valor: resumoLote.ingredientesIgnorados },
                  { rotulo: 'Produtos criados', valor: resumoLote.produtosCriados },
                ].map((item) => (
                  <Card key={item.rotulo} className="bg-muted/20">
                    <CardContent className="pt-4 pb-3">
                      <p className="text-xs text-muted-foreground">{item.rotulo}</p>
                      <p className="text-2xl font-bold tabular-nums text-foreground">{item.valor}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
              {resumoLote.correcoesAutomaticas &&
              (resumoLote.correcoesAutomaticas.quantidadePorExtenso > 0 ||
                resumoLote.correcoesAutomaticas.unidadesNormalizadas > 0 ||
                resumoLote.correcoesAutomaticas.quantidadeUnidadeSeparadas > 0) ? (
                <div className="rounded-lg border bg-muted/20 p-4 space-y-2">
                  <p className="text-sm font-medium text-foreground">
                    Correções automáticas realizadas
                  </p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {resumoLote.correcoesAutomaticas.quantidadePorExtenso > 0 ? (
                      <li>
                        Quantidade por extenso →{' '}
                        {resumoLote.correcoesAutomaticas.quantidadePorExtenso}
                      </li>
                    ) : null}
                    {resumoLote.correcoesAutomaticas.unidadesNormalizadas > 0 ? (
                      <li>
                        Unidades normalizadas →{' '}
                        {resumoLote.correcoesAutomaticas.unidadesNormalizadas}
                      </li>
                    ) : null}
                    {resumoLote.correcoesAutomaticas.quantidadeUnidadeSeparadas > 0 ? (
                      <li>
                        Quantidade + unidade separadas →{' '}
                        {resumoLote.correcoesAutomaticas.quantidadeUnidadeSeparadas}
                      </li>
                    ) : null}
                  </ul>
                </div>
              ) : null}
              <p className="text-sm text-muted-foreground">
                Tempo total:{' '}
                <span className="font-medium text-foreground">
                  {resumoLote.tempoMs < 1000
                    ? `${resumoLote.tempoMs} ms`
                    : `${(resumoLote.tempoMs / 1000).toFixed(1)} s`}
                </span>
              </p>
              <div className="flex flex-wrap gap-2 justify-end">
                <Button type="button" variant="outline" onClick={resetar}>
                  Importar outra planilha
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    if (checklistSessao?.todasResolvidas) {
                      finalizarSessaoImportacao();
                      return;
                    }
                    resetar();
                  }}
                >
                  {checklistSessao && !checklistSessao.todasResolvidas
                    ? 'Continuar depois'
                    : 'Concluir'}
                </Button>
              </div>
            </div>
          ) : null}

          {etapa === 'resumo' && resumo && !modoLoteFichas ? (
            deveMostrarTransicaoInsumosParaFichas(stashFichasPausadas) &&
            stashFichasPausadas ? (
              (() => {
                const contagem = contarInsumosImportadosNasLinhas(
                  linhas as Array<{
                    status: string;
                    registro: { categoria?: string } | null;
                    decisaoDuplicado?: string;
                    preparadoNaImportacao?: boolean;
                  }>,
                );
                const qtdFichas = estimarQuantidadeFichasNoStash(stashFichasPausadas);
                const transicao = montarMensagemTransicaoInsumosParaFichas({
                  qtdIngredientes: contagem.ingredientes,
                  qtdEmbalagens: contagem.embalagens,
                  qtdFichas,
                });
                return (
                  <div className="space-y-4">
                    <AssistenteImportacao
                      semantico="positive"
                      mensagem="Primeira parte concluída. Ainda há fichas técnicas neste arquivo para processarmos juntos."
                    />
                    <div className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 text-positive-surface-foreground"
                        size={22}
                      />
                      <div className="space-y-1">
                        <h3 className="text-base font-semibold text-foreground">
                          {transicao.titulo}
                        </h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {transicao.corpo}
                        </p>
                      </div>
                    </div>
                    <ConquistasImportacao
                      titulo="Nesta etapa"
                      itens={[
                        ...(contagem.ingredientes > 0
                          ? [
                              {
                                id: 'ing',
                                texto: `${contagem.ingredientes} ingrediente${contagem.ingredientes === 1 ? '' : 's'}`,
                              },
                            ]
                          : []),
                        ...(contagem.embalagens > 0
                          ? [
                              {
                                id: 'emb',
                                texto: `${contagem.embalagens} embalagem${contagem.embalagens === 1 ? '' : 'ens'}`,
                              },
                            ]
                          : []),
                        {
                          id: 'fichas-pendentes',
                          texto: `${qtdFichas} ficha${qtdFichas === 1 ? '' : 's'} técnica${qtdFichas === 1 ? '' : 's'} aguardando`,
                        },
                      ]}
                    />
                    <div className="flex flex-wrap gap-2 justify-between items-center pt-1">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={continuarDepoisMantendoStashFichas}
                      >
                        Continuar depois
                      </Button>
                      <Button
                        type="button"
                        onClick={() => void retomarFichasAposIngredientes()}
                      >
                        {transicao.cta}
                      </Button>
                    </div>
                  </div>
                );
              })()
            ) : deveMostrarResumoFinalImportacao(stashFichasPausadas) ? (
            <div className="space-y-4">
              <AssistenteImportacao
                semantico="positive"
                mensagem={MENSAGENS_ASSISTENTE_ETAPA.resumo}
              />
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 text-positive-surface-foreground" size={22} />
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-foreground">
                    Importação concluída. Agora vamos preparar sua precificação.
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {mensagemResumoFinal(resumo)}
                  </p>
                </div>
              </div>
              <ConquistasImportacao
                titulo="Importamos"
                itens={[
                  ...(resumo.importados > 0
                    ? [{ id: 'imp', texto: `${resumo.importados} itens importados` }]
                    : []),
                  ...(resumo.atualizados > 0
                    ? [{ id: 'upd', texto: `${resumo.atualizados} itens atualizados` }]
                    : []),
                  ...(() => {
                    const totalAuto =
                      (resumo.correcoesAutomaticas?.quantidadePorExtenso ?? 0) +
                      (resumo.correcoesAutomaticas?.unidadesNormalizadas ?? 0) +
                      (resumo.correcoesAutomaticas?.quantidadeUnidadeSeparadas ?? 0);
                    return totalAuto > 0
                      ? [{ id: 'auto', texto: `${totalAuto} correções automáticas` }]
                      : [];
                  })(),
                ]}
              />
              {resumo.erros > 0 ? (
                <div className="rounded-lg border border-attention-surface-foreground/30 bg-attention-surface/20 px-4 py-3 text-sm text-attention-surface-foreground">
                  Apenas {resumo.erros} item{resumo.erros === 1 ? '' : 's'} precisa
                  {resumo.erros === 1 ? '' : 'm'} da sua atenção.
                </div>
              ) : null}
              <PrepareSuaPrecificacao
                progresso={progressoPreparacaoPrecificacao}
                adiados={adiadosConfigPreparacao}
                recemImportado
                onConfigurar={abrirConfigPreparacao}
              />
              <ProximosPassosImportacao />
              <ResumoPendenciasPrecificacao
                dados={resumoPendenciasPrecificacao}
                onResolverItem={(acao) => {
                  if (acao === 'compra') {
                    navigate('/ingredientes');
                    return;
                  }
                  if (acao === 'tempo' || acao === 'ingredientes') {
                    if (acao === 'tempo' && resumoPendenciasPrecificacao.precisamTempo > 0) {
                      setAssistenteTempoAberto(true);
                      return;
                    }
                    navigate('/fichas-tecnicas');
                  }
                }}
              />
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
                        <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', item.ponto)} aria-hidden />
                        <p className="text-xs text-muted-foreground">{item.rotulo}</p>
                      </div>
                      <p className={cn('text-3xl font-bold tabular-nums', item.valorClasse)}>
                        {item.valor}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
              {resumo.correcoesAutomaticas &&
              (resumo.correcoesAutomaticas.quantidadePorExtenso > 0 ||
                resumo.correcoesAutomaticas.unidadesNormalizadas > 0 ||
                resumo.correcoesAutomaticas.quantidadeUnidadeSeparadas > 0) ? (
                <div className="rounded-lg border bg-muted/20 p-4 space-y-2">
                  <p className="text-sm font-medium text-foreground">
                    Correções automáticas realizadas
                  </p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {resumo.correcoesAutomaticas.quantidadePorExtenso > 0 ? (
                      <li>
                        Quantidade por extenso → {resumo.correcoesAutomaticas.quantidadePorExtenso}
                      </li>
                    ) : null}
                    {resumo.correcoesAutomaticas.unidadesNormalizadas > 0 ? (
                      <li>
                        Unidades normalizadas → {resumo.correcoesAutomaticas.unidadesNormalizadas}
                      </li>
                    ) : null}
                    {resumo.correcoesAutomaticas.quantidadeUnidadeSeparadas > 0 ? (
                      <li>
                        Quantidade + unidade separadas →{' '}
                        {resumo.correcoesAutomaticas.quantidadeUnidadeSeparadas}
                      </li>
                    ) : null}
                  </ul>
                </div>
              ) : null}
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
              <div className="flex flex-wrap gap-2 justify-end">
                <Button type="button" variant="outline" onClick={resetar}>
                  Importar outra planilha
                </Button>
                <Button type="button" onClick={resetar}>
                  Concluir
                </Button>
              </div>
            </div>
            ) : null
          ) : null}

          <ModalPalavrasEmbalagem
            open={modalPalavrasEmbalagemAberto}
            palavrasIniciais={
              sessaoEmbalagens.palavras.length > 0
                ? sessaoEmbalagens.palavras
                : palavrasEmbalagemSalvas
            }
            onOpenChange={(open) => {
              setModalPalavrasEmbalagemAberto(open);
              // Se abriu a partir do "Sim" sem palavras salvas e fechou sem confirmar, volta à pergunta
              if (!open && faseEmbalagem === 'pergunta' && !sessaoEmbalagens.ativa) {
                /* permanece na pergunta */
              }
            }}
            onConfirmar={(palavras) => {
              if (faseEmbalagem === 'pergunta') {
                confirmarPalavrasEmbalagem(palavras);
                return;
              }
              salvarPalavrasEmbalagem(tenantId, palavras);
              setSessaoEmbalagens({ ativa: true, palavras });
              setModalPalavrasEmbalagemAberto(false);
              toast.success('Palavras de embalagem atualizadas.');
            }}
          />

          <ConfirmacaoEmbalagensSugeridas
            open={confirmacaoEmbalagemAberta}
            candidatos={candidatosEmbalagem}
            onOpenChange={setConfirmacaoEmbalagemAberta}
            onConfirmar={aplicarEmbalagensConfirmadas}
          />

          <AssistenteTempoPreparo
            open={assistenteTempoAberto}
            onOpenChange={setAssistenteTempoAberto}
            produtos={produtos}
            onConcluido={() => {
              void aoSalvarConfigPreparacao();
            }}
          />
          <ModalConfigMaoDeObra
            open={modalConfigPrecificacao === 'mao-obra'}
            onOpenChange={(open) => {
              if (!open) setModalConfigPrecificacao(null);
            }}
            onSalvo={() => void aoSalvarConfigPreparacao()}
          />
          <ModalConfigCustosFixos
            open={modalConfigPrecificacao === 'custos-fixos'}
            onOpenChange={(open) => {
              if (!open) setModalConfigPrecificacao(null);
            }}
            onAdiar={() => {
              setAdiadosConfigPreparacao((prev) =>
                prev.includes('custos-fixos') ? prev : [...prev, 'custos-fixos'],
              );
            }}
            onSalvo={() => {
              setAdiadosConfigPreparacao((prev) => prev.filter((id) => id !== 'custos-fixos'));
              void aoSalvarConfigPreparacao();
            }}
          />
          <ModalConfigProLabore
            open={modalConfigPrecificacao === 'pro-labore'}
            onOpenChange={(open) => {
              if (!open) setModalConfigPrecificacao(null);
            }}
            onSalvo={() => void aoSalvarConfigPreparacao()}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function LinhaNome({
  linha,
  tipoId,
}: {
  linha: LinhaPreVisualizacao<unknown>;
  tipoId: TipoImportacaoId | null;
}) {
  const reg = linha.registro as
    | RegistroInsumoImportacao
    | RegistroProdutoImportacao
    | RegistroFichaImportacao
    | null;

  if (tipoId === 'fichas') {
    const id = identidadeLinhaFicha(linha as LinhaPreVisualizacao<RegistroFichaImportacao>);
    if (!id.nomeProduto && !id.nomeInsumo) {
      return <p className="font-medium text-foreground">—</p>;
    }
    return (
      <div className="space-y-1">
        <div>
          <p className="text-[11px] text-muted-foreground">Produto</p>
          <p className="font-medium text-foreground">{id.nomeProduto || '—'}</p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Ingrediente</p>
          <p className="text-xs text-foreground">{id.nomeInsumo || '—'}</p>
        </div>
      </div>
    );
  }

  if (!reg) return <p className="font-medium text-foreground">—</p>;
  if ('nome' in reg) {
    return (
      <div>
        <p className="text-[11px] text-muted-foreground">
          {tipoId === 'insumos' ? 'Ingrediente' : 'Registro'}
        </p>
        <p className="font-medium text-foreground">{reg.nome}</p>
      </div>
    );
  }
  return <p className="font-medium text-foreground">—</p>;
}

function LinhaDetalhes({
  linha,
  tipoId,
}: {
  linha: LinhaPreVisualizacao<unknown>;
  tipoId: TipoImportacaoId | null;
}) {
  const reg = linha.registro as
    | RegistroInsumoImportacao
    | RegistroProdutoImportacao
    | RegistroFichaImportacao
    | null;

  if (tipoId === 'fichas') {
    const ficha = linha as LinhaPreVisualizacao<RegistroFichaImportacao>;
    const qtd = reg && 'quantidade' in reg ? reg.quantidade : null;
    const unidade = reg && 'unidade' in reg ? reg.unidade : null;
    let acao = '—';
    if (ficha.insumoAusenteNome) {
      acao =
        ficha.decisaoInsumoAusente === 'selecionar'
          ? '✓ Selecionar existente'
          : ficha.decisaoInsumoAusente === 'ignorar'
            ? 'Ignorar'
            : '✓ Criar ingrediente';
    } else if (ficha.produtoAusenteNome) {
      acao =
        ficha.decisaoProdutoAusente === 'selecionar'
          ? '✓ Selecionar existente'
          : ficha.decisaoProdutoAusente === 'ignorar'
            ? 'Ignorar'
            : '✓ Criar produto';
    } else if (ficha.status === 'ok') {
      acao = '✓ Cadastros prontos';
    }
    return (
      <div className="space-y-1 text-xs">
        <p className="text-muted-foreground">Quantidade</p>
        <p className="font-medium">
          {qtd != null && unidade
            ? `${qtd} ${getUnidadeAbreviada(unidade)}`
            : '—'}
        </p>
        <p className="text-muted-foreground mt-1">Ação</p>
        <p className="font-medium">{acao}</p>
      </div>
    );
  }

  if (tipoId === 'insumos' && reg && 'preco' in reg && 'quantidade' in reg) {
    const pendente =
      reg.interpretacao?.estado !== 'ok' || reg.preco <= 0 || reg.quantidade <= 0;
    const acao =
      linha.status === 'duplicado'
        ? linha.decisaoDuplicado === 'criar-novo'
          ? '✓ Criar novo'
          : linha.decisaoDuplicado === 'ignorar'
            ? 'Ignorar'
            : '✓ Reutilizar'
        : linha.preparadoNaImportacao
          ? '✓ Preparado'
          : pendente
            ? 'Corrigir dados de compra'
            : '✓ Criar ingrediente';
    return (
      <div className="space-y-1.5 text-xs">
        <div>
          <p className="text-muted-foreground">Quantidade</p>
          <p className="font-medium">
            {pendente && reg.quantidade <= 0
              ? reg.quantidadeBruta
                ? `${reg.quantidadeBruta}${reg.unidadeCompraBruta ? ` (${reg.unidadeCompraBruta})` : ''} — confirmar`
                : '—'
              : `${reg.quantidade} ${getUnidadeAbreviada(reg.unidade)}`}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Preço</p>
          <p className="font-medium tabular-nums">
            {pendente && reg.preco <= 0
              ? reg.precoBruto
                ? `Valor encontrado: "${reg.precoBruto}"`
                : 'Preço de compra não reconhecido'
              : formatarMoeda(reg.preco)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Ação</p>
          <p className="font-medium">{acao}</p>
        </div>
      </div>
    );
  }

  if (!reg) return <span className="text-muted-foreground">—</span>;

  if (tipoId === 'produtos' && 'precoVenda' in reg) {
    return (
      <div className="space-y-1 text-xs">
        <p className="text-muted-foreground">Categoria</p>
        <p className="font-medium capitalize">{reg.categoria ?? '—'}</p>
        <p className="text-muted-foreground mt-1">Preço de venda</p>
        <p className="font-medium tabular-nums">
          {reg.precoVenda != null ? formatarMoeda(reg.precoVenda) : 'Sem preço (será precificado depois)'}
        </p>
      </div>
    );
  }

  if ('preco' in reg && 'quantidade' in reg) {
    const custo = reg.quantidade > 0 ? reg.preco / reg.quantidade : null;
    const ehEmbalagem = reg.categoria === 'embalagem';
    return (
      <div className="space-y-1.5 text-xs">
        <div>
          <p className="text-muted-foreground">
            {ehEmbalagem ? 'Quantidade da embalagem' : 'Quantidade'}
          </p>
          <p className="font-medium">
            {reg.quantidade}{' '}
            {ehEmbalagem ? (reg.quantidade === 1 ? 'unidade' : 'unidades') : getUnidadeAbreviada(reg.unidade)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Preço da embalagem</p>
          <p className="font-medium tabular-nums">{formatarMoeda(reg.preco)}</p>
        </div>
        {custo != null ? (
          <div>
            <p className="text-muted-foreground">
              {ehEmbalagem ? 'Custo por unidade' : `Custo por ${getUnidadeAbreviada(reg.unidade)}`}
            </p>
            <p className="font-medium tabular-nums">{formatarCustoUnitario(custo)}</p>
          </div>
        ) : null}
      </div>
    );
  }

  return <span className="text-muted-foreground">—</span>;
}
