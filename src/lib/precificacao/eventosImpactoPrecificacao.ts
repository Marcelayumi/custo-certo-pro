import type { QueryClient } from '@tanstack/react-query';
import { productHealthService } from '@/lib/productHealth';
import type { ProductHealth } from '@/lib/productHealth';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem } from '@/lib/formatters';
import { productsApiQueryKey } from '@/lib/products/queryKeys';
import { technicalSheetsApiQueryKey } from '@/lib/fichas/queryKeys';
import type { FichaResumo } from '@/lib/products/enrichProdutos';

/** Tipos de origem — extensível para taxas, iFood, markup, CMV, impostos etc. */
export type TipoEventoImpactoPrecificacao =
  | 'ingrediente'
  | 'embalagem'
  | 'custo-fixo'
  | 'pro-labore'
  | 'rendimento-ficha'
  | 'tempo-producao'
  | 'taxa-cartao'
  | 'ifood'
  | 'lucro-desejado'
  | 'markup'
  | 'cmv'
  | 'imposto';

export type StatusRegistroImpacto = 'pendente' | 'resolvido';

export type SnapshotProdutoImpacto = {
  produtoId: string;
  nome: string;
  custoProducao: number;
  margemPercentual: number;
  precoVenda: number;
};

export type ProdutoRegistroImpacto = {
  id: string;
  nome: string;
};

/**
 * Registro de impacto — evento específico de alteração que afetou o portfólio.
 * Persistido em localStorage por tenant; preparado para histórico e múltiplos impactos.
 */
export type RegistroImpactoPrecificacao = {
  id: string;
  tipo: TipoEventoImpactoPrecificacao;
  criadoEm: number;
  status: StatusRegistroImpacto;
  resolvidoEm?: number;
  origemRotulo: string;
  /** ID da entidade de origem (ex.: insumo) — útil para filtros futuros. */
  origemEntidadeId?: string;
  valorAnterior?: number | string | null;
  valorNovo?: number | string | null;
  percentualAlteracao?: number | null;
  snapshotsAntes: Record<string, SnapshotProdutoImpacto>;
  produtoIdsDiretos: string[];
  /** Lista congelada dos produtos realmente afetados por este evento. */
  produtosImpactados?: ProdutoRegistroImpacto[];
  produtosRevisados: string[];
};

/** Alias legado — mesmo tipo do registro de impacto. */
export type EventoImpactoPrecificacao = RegistroImpactoPrecificacao;

export type ProdutoImpactoDetalhe = {
  id: string;
  nome: string;
  custoAnterior: number | null;
  custoAtual: number | null;
  custoVariacao: number | null;
  margemAnterior: number | null;
  margemAtual: number | null;
  margemVariacaoPontos: number | null;
  temComparacaoCusto: boolean;
  temComparacaoMargem: boolean;
  revisado: boolean;
};

export type DetalhesImpactoModal = {
  eventoId: string;
  tipo: TipoEventoImpactoPrecificacao;
  status: StatusRegistroImpacto;
  dataAlteracao: string;
  dataResolucao?: string;
  origemRotulo: string;
  valorAnterior?: string;
  valorNovo?: string;
  percentualAlteracao?: string;
  produtos: ProdutoImpactoDetalhe[];
};

export type CentralImpactoPrecificacao = {
  modo: 'alerta' | 'progresso';
  eventoId: string;
  titulo: string;
  mensagemPrincipal: string;
  ingredienteAlterado: string;
  dataAlteracao: string;
  percentualAlteracao?: string;
  produtosAfetadosTotal: number;
  produtosRevisadosTotal: number;
  produtosPendentesRevisao: number;
  percentualConcluido: number;
  textoProgresso: string;
  produtoIdsAfetados: string[];
  produtoIdsPendentes: string[];
  detalhesModal: DetalhesImpactoModal;
};

const STORAGE_PREFIX = 'custocerto:eventos-impacto-precificacao:';
const EVENTO_IMPACTO_ATUALIZADO = 'custocerto:impacto-precificacao-atualizado';
const MAX_EVENTOS = 50;

const EPS_CUSTO = 0.005;
const EPS_MARGEM = 0.05;

function storageKey(tenantId: string): string {
  return `${STORAGE_PREFIX}${tenantId}`;
}

function normalizarRegistro(raw: Partial<RegistroImpactoPrecificacao>): RegistroImpactoPrecificacao | null {
  if (!raw?.id || !raw.tipo || !raw.criadoEm || !raw.origemRotulo) return null;
  return {
    id: raw.id,
    tipo: raw.tipo,
    criadoEm: raw.criadoEm,
    status: raw.status ?? 'pendente',
    resolvidoEm: raw.resolvidoEm,
    origemRotulo: raw.origemRotulo,
    origemEntidadeId: raw.origemEntidadeId,
    valorAnterior: raw.valorAnterior,
    valorNovo: raw.valorNovo,
    percentualAlteracao: raw.percentualAlteracao ?? null,
    snapshotsAntes: raw.snapshotsAntes ?? {},
    produtoIdsDiretos: raw.produtoIdsDiretos ?? [],
    produtosImpactados: raw.produtosImpactados,
    produtosRevisados: raw.produtosRevisados ?? [],
  };
}

function sanitizarRegistrosImpacto(
  registros: RegistroImpactoPrecificacao[],
): RegistroImpactoPrecificacao[] {
  return registros.map((registro) => {
    if (registro.tipo === 'tempo-producao' && registro.status === 'pendente') {
      return {
        ...registro,
        status: 'resolvido',
        resolvidoEm: Date.now(),
      };
    }
    return registro;
  });
}

function lerRegistros(tenantId: string): RegistroImpactoPrecificacao[] {
  try {
    const raw = localStorage.getItem(storageKey(tenantId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<RegistroImpactoPrecificacao>[];
    if (!Array.isArray(parsed)) return [];
    const normalizados = parsed
      .map((item) => normalizarRegistro(item))
      .filter((item): item is RegistroImpactoPrecificacao => item !== null);
    const sanitizados = sanitizarRegistrosImpacto(normalizados);
    const houveLimpeza = sanitizados.some(
      (registro, index) => registro.status !== normalizados[index]?.status,
    );
    if (houveLimpeza) {
      salvarRegistros(tenantId, sanitizados, true);
    }
    return sanitizados;
  } catch {
    return [];
  }
}

function salvarRegistros(
  tenantId: string,
  registros: RegistroImpactoPrecificacao[],
  silencioso = false,
): void {
  try {
    localStorage.setItem(storageKey(tenantId), JSON.stringify(registros.slice(-MAX_EVENTOS)));
    if (!silencioso) notificarRegistroImpactoAtualizado();
  } catch {
    // ignore
  }
}

export function notificarRegistroImpactoAtualizado(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENTO_IMPACTO_ATUALIZADO));
}

export function escutarAtualizacoesRegistroImpacto(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = () => callback();
  window.addEventListener(EVENTO_IMPACTO_ATUALIZADO, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(EVENTO_IMPACTO_ATUALIZADO, handler);
    window.removeEventListener('storage', handler);
  };
}

function gerarIdEvento(): string {
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function plural(n: number, singular: string, pluralizado: string): string {
  return n === 1 ? singular : pluralizado;
}

export function calcularPercentualAlteracao(
  valorAnterior: number | string | null | undefined,
  valorNovo: number | string | null | undefined,
): number | null {
  const anterior = typeof valorAnterior === 'number' ? valorAnterior : Number(valorAnterior);
  const novo = typeof valorNovo === 'number' ? valorNovo : Number(valorNovo);
  if (!Number.isFinite(anterior) || !Number.isFinite(novo) || anterior === 0) return null;
  return ((novo - anterior) / Math.abs(anterior)) * 100;
}

export function formatarDataHoraImpacto(timestamp: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function capturarSnapshotPortifolioPrecificacao(
  produtos: ProdutoListItem[],
  fichas: Array<{ produto_id: string; custo_total?: number }>,
): Record<string, SnapshotProdutoImpacto> {
  const report = productHealthService.avaliarCatalogo(produtos, fichas);
  const out: Record<string, SnapshotProdutoImpacto> = {};
  for (const item of report.itens) {
    if (item.tipo === 'preparo') continue;
    out[item.produtoId] = {
      produtoId: item.produtoId,
      nome: item.nome,
      custoProducao: item.custoProducao,
      margemPercentual: item.margemPercentual,
      precoVenda: item.precoVenda,
    };
  }
  return out;
}

export function obterDadosCatalogoDoCache(
  queryClient: QueryClient,
  tenantId: string,
): { produtos: ProdutoListItem[]; fichas: FichaResumo[] } {
  const produtos = queryClient.getQueryData<ProdutoListItem[]>(productsApiQueryKey(tenantId)) ?? [];
  const fichas = queryClient.getQueryData<FichaResumo[]>(technicalSheetsApiQueryKey(tenantId)) ?? [];
  return { produtos, fichas };
}

export function registrarEventoImpactoPrecificacao(input: {
  tenantId: string;
  tipo: TipoEventoImpactoPrecificacao;
  origemRotulo: string;
  origemEntidadeId?: string;
  valorAnterior?: number | string | null;
  valorNovo?: number | string | null;
  snapshotsAntes: Record<string, SnapshotProdutoImpacto>;
  produtoIdsDiretos?: string[];
}): RegistroImpactoPrecificacao {
  const evento: RegistroImpactoPrecificacao = {
    id: gerarIdEvento(),
    tipo: input.tipo,
    criadoEm: Date.now(),
    status: 'pendente',
    origemRotulo: input.origemRotulo,
    origemEntidadeId: input.origemEntidadeId,
    valorAnterior: input.valorAnterior,
    valorNovo: input.valorNovo,
    percentualAlteracao: calcularPercentualAlteracao(input.valorAnterior, input.valorNovo),
    snapshotsAntes: input.snapshotsAntes,
    produtoIdsDiretos: input.produtoIdsDiretos ?? [],
    produtosRevisados: [],
  };

  const registros = lerRegistros(input.tenantId).filter((e) => e.id !== evento.id);
  registros.push(evento);
  salvarRegistros(input.tenantId, registros);
  return evento;
}

export function calcularIdsAfetadosEvento(
  evento: RegistroImpactoPrecificacao,
  saudePorProduto: Map<string, ProductHealth>,
): string[] {
  if (evento.tipo === 'tempo-producao') {
    return [];
  }

  const usaDependenciaFicha =
    evento.tipo === 'ingrediente' ||
    evento.tipo === 'embalagem' ||
    evento.tipo === 'rendimento-ficha';

  const candidatos = usaDependenciaFicha
    ? (evento.produtoIdsDiretos ?? [])
    : Object.keys(evento.snapshotsAntes);

  if (usaDependenciaFicha && candidatos.length === 0) {
    return [];
  }

  const afetados: string[] = [];
  for (const id of candidatos) {
    const antes = evento.snapshotsAntes[id];
    const agora = saudePorProduto.get(id);
    if (!antes || !agora) continue;
    const custoMudou = Math.abs(agora.custoProducao - antes.custoProducao) > EPS_CUSTO;
    const margemMudou = Math.abs(agora.margemPercentual - antes.margemPercentual) > EPS_MARGEM;
    if (custoMudou || margemMudou) {
      afetados.push(id);
    }
  }

  return [...new Set(afetados)];
}

export function congelarProdutosImpactados(
  evento: RegistroImpactoPrecificacao,
  saudePorProduto: Map<string, ProductHealth>,
): ProdutoRegistroImpacto[] {
  const usaDependenciaFicha =
    evento.tipo === 'ingrediente' ||
    evento.tipo === 'embalagem' ||
    evento.tipo === 'rendimento-ficha';

  if (
    evento.produtosImpactados?.length &&
    (!usaDependenciaFicha || evento.status === 'resolvido')
  ) {
    return evento.produtosImpactados;
  }

  const ids = calcularIdsAfetadosEvento(evento, saudePorProduto);
  return ids
    .map((id) => {
      const saude = saudePorProduto.get(id);
      const snapshot = evento.snapshotsAntes[id];
      const nome = saude?.nome ?? snapshot?.nome ?? id;
      return { id, nome: formatarNomeExibicao(nome) };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function persistirCongelamentoProdutos(
  tenantId: string,
  eventoId: string,
  produtosImpactados: ProdutoRegistroImpacto[],
): void {
  const registros = lerRegistros(tenantId).map((registro) =>
    registro.id === eventoId ? { ...registro, produtosImpactados } : registro,
  );
  salvarRegistros(tenantId, registros, true);
}

function marcarRegistroResolvido(tenantId: string, eventoId: string): void {
  const registros = lerRegistros(tenantId).map((registro) =>
    registro.id === eventoId
      ? { ...registro, status: 'resolvido' as const, resolvidoEm: Date.now() }
      : registro,
  );
  salvarRegistros(tenantId, registros);
}

export function marcarProdutoImpactoRevisado(tenantId: string, produtoId: string): void {
  let registros = lerRegistros(tenantId).map((registro) => {
    if (registro.status !== 'pendente') return registro;
    if (registro.produtosRevisados.includes(produtoId)) return registro;
    const afetados = registro.produtosImpactados?.map((p) => p.id) ?? [];
    if (afetados.length > 0 && !afetados.includes(produtoId)) return registro;
    return {
      ...registro,
      produtosRevisados: [...registro.produtosRevisados, produtoId],
    };
  });

  registros = registros.map((registro) => {
    if (registro.status !== 'pendente' || !registro.produtosImpactados?.length) return registro;
    const todosRevisados = registro.produtosImpactados.every((produto) =>
      registro.produtosRevisados.includes(produto.id),
    );
    if (!todosRevisados) return registro;
    return {
      ...registro,
      status: 'resolvido' as const,
      resolvidoEm: Date.now(),
    };
  });

  salvarRegistros(tenantId, registros);
}

function formatarValorEvento(
  tipo: TipoEventoImpactoPrecificacao,
  valor: number | string | null | undefined,
): string | undefined {
  if (valor === null || valor === undefined || valor === '') return undefined;
  if (typeof valor === 'number') {
    if (tipo === 'rendimento-ficha' || tipo === 'tempo-producao') {
      return String(valor);
    }
    return formatarMoeda(valor);
  }
  return String(valor);
}

function rotuloIngredienteImpacto(origemRotulo: string): string {
  return origemRotulo.replace(/^Ingrediente\s+"/i, '').replace(/^Embalagem\s+"/i, '').replace(/"$/, '').trim();
}

function mensagemPrincipalImpacto(
  tipo: TipoEventoImpactoPrecificacao,
  origemRotulo: string,
  quantidade: number,
): string {
  const nome = rotuloIngredienteImpacto(origemRotulo);

  switch (tipo) {
    case 'ingrediente':
      return `A alteração no preço da ${nome} impactou ${quantidade} ${plural(quantidade, 'produto', 'produtos')}.`;
    case 'embalagem':
      return `A alteração no custo da embalagem ${nome} impactou ${quantidade} ${plural(quantidade, 'produto', 'produtos')}.`;
    case 'custo-fixo':
      return `A alteração no custo fixo ${nome} impactou ${quantidade} ${plural(quantidade, 'produto', 'produtos')}.`;
    case 'pro-labore':
      return `A alteração na mão de obra impactou ${quantidade} ${plural(quantidade, 'produto', 'produtos')}.`;
    case 'rendimento-ficha':
      return `A alteração de rendimento em ${nome} impactou ${quantidade} ${plural(quantidade, 'produto', 'produtos')}.`;
    case 'tempo-producao':
      return `A alteração de tempo de produção em ${nome} impactou ${quantidade} ${plural(quantidade, 'produto', 'produtos')}.`;
    default:
      return `A alteração em ${nome} impactou ${quantidade} ${plural(quantidade, 'produto', 'produtos')}.`;
  }
}

function textoProgressoRevisao(total: number, pendentes: number): string {
  if (pendentes <= 0) return 'Todos revisados';
  if (pendentes === total) return `${total} ${plural(total, 'produto afetado', 'produtos afetados')}`;
  return `${pendentes} ${plural(pendentes, 'pendente', 'pendentes')}`;
}

function podeCompararCustoSnapshot(antes: SnapshotProdutoImpacto | undefined): boolean {
  return !!antes && antes.custoProducao > EPS_CUSTO;
}

function podeCompararMargemSnapshot(antes: SnapshotProdutoImpacto | undefined): boolean {
  return !!antes && antes.precoVenda > 0 && antes.custoProducao > EPS_CUSTO;
}

function calcularDetalhesProduto(
  id: string,
  nome: string,
  antes: SnapshotProdutoImpacto | undefined,
  agora: ProductHealth | undefined,
  revisado: boolean,
): ProdutoImpactoDetalhe {
  const custoAtual = agora && agora.custoProducao > 0 ? agora.custoProducao : null;
  const margemAtual =
    agora && agora.precoVenda > 0 && agora.margemClassificacao !== 'INDEFINIDA'
      ? agora.margemPercentual
      : null;

  const temComparacaoCusto = podeCompararCustoSnapshot(antes) && custoAtual !== null;
  const temComparacaoMargem = podeCompararMargemSnapshot(antes) && margemAtual !== null;

  const custoAnterior = temComparacaoCusto ? antes!.custoProducao : null;
  const custoVariacao =
    temComparacaoCusto && custoAtual !== null ? custoAtual - antes!.custoProducao : null;

  const margemAnterior = temComparacaoMargem ? antes!.margemPercentual : null;
  const margemVariacaoPontos =
    temComparacaoMargem && margemAtual !== null ? margemAtual - antes!.margemPercentual : null;

  return {
    id,
    nome: formatarNomeExibicao(nome),
    custoAnterior,
    custoAtual,
    custoVariacao,
    margemAnterior,
    margemAtual,
    margemVariacaoPontos,
    temComparacaoCusto,
    temComparacaoMargem,
    revisado,
  };
}

function montarDetalhesModal(
  evento: RegistroImpactoPrecificacao,
  saudePorProduto: Map<string, ProductHealth>,
  produtosImpactados: ProdutoRegistroImpacto[],
): DetalhesImpactoModal {
  const produtos: ProdutoImpactoDetalhe[] = [];

  for (const produto of produtosImpactados) {
    const agora = saudePorProduto.get(produto.id);
    const antes = evento.snapshotsAntes[produto.id];
    const nome = produto.nome ?? agora?.nome ?? antes?.nome ?? produto.id;
    const revisado = evento.produtosRevisados.includes(produto.id);
    produtos.push(calcularDetalhesProduto(produto.id, nome, antes, agora, revisado));
  }

  const percentual = evento.percentualAlteracao;

  return {
    eventoId: evento.id,
    tipo: evento.tipo,
    status: evento.status,
    dataAlteracao: formatarDataHoraImpacto(evento.criadoEm),
    dataResolucao: evento.resolvidoEm ? formatarDataHoraImpacto(evento.resolvidoEm) : undefined,
    origemRotulo: rotuloIngredienteImpacto(evento.origemRotulo),
    valorAnterior: formatarValorEvento(evento.tipo, evento.valorAnterior),
    valorNovo: formatarValorEvento(evento.tipo, evento.valorNovo),
    percentualAlteracao:
      percentual !== null && percentual !== undefined ? formatarPorcentagem(percentual) : undefined,
    produtos,
  };
}

function obterRegistroPendenteMaisRecente(
  tenantId: string,
): RegistroImpactoPrecificacao | null {
  const pendentes = lerRegistros(tenantId)
    .filter((registro) => registro.status === 'pendente')
    .sort((a, b) => b.criadoEm - a.criadoEm);
  return pendentes[0] ?? null;
}

export function construirAlertaImpactoPrecificacao(input: {
  tenantId?: string;
  saudePorProduto: Map<string, ProductHealth>;
}): CentralImpactoPrecificacao | null {
  if (!input.tenantId) return null;

  const evento = obterRegistroPendenteMaisRecente(input.tenantId);
  if (!evento) return null;

  const produtosImpactados = congelarProdutosImpactados(evento, input.saudePorProduto);

  if (!evento.produtosImpactados?.length && produtosImpactados.length > 0) {
    persistirCongelamentoProdutos(input.tenantId, evento.id, produtosImpactados);
  }

  if (produtosImpactados.length === 0) {
    marcarRegistroResolvido(input.tenantId, evento.id);
    return construirAlertaImpactoPrecificacao(input);
  }

  const idsAfetados = produtosImpactados.map((produto) => produto.id);
  const pendentes = idsAfetados.filter((id) => !evento.produtosRevisados.includes(id));

  if (pendentes.length === 0) {
    marcarRegistroResolvido(input.tenantId, evento.id);
    return null;
  }

  const detalhesModal = montarDetalhesModal(evento, input.saudePorProduto, produtosImpactados);
  const ingredienteAlterado = rotuloIngredienteImpacto(evento.origemRotulo);
  const dataAlteracao = formatarDataHoraImpacto(evento.criadoEm);
  const percentual = evento.percentualAlteracao;
  const revisados = idsAfetados.length - pendentes.length;
  const percentualConcluido =
    idsAfetados.length > 0 ? Math.round((revisados / idsAfetados.length) * 100) : 0;

  return {
    modo: revisados > 0 ? 'progresso' : 'alerta',
    eventoId: evento.id,
    titulo: 'Impacto detectado',
    mensagemPrincipal: mensagemPrincipalImpacto(evento.tipo, evento.origemRotulo, idsAfetados.length),
    ingredienteAlterado,
    dataAlteracao,
    percentualAlteracao:
      percentual !== null && percentual !== undefined ? formatarPorcentagem(percentual) : undefined,
    produtosAfetadosTotal: idsAfetados.length,
    produtosRevisadosTotal: revisados,
    produtosPendentesRevisao: pendentes.length,
    percentualConcluido,
    textoProgresso: textoProgressoRevisao(idsAfetados.length, pendentes.length),
    produtoIdsAfetados: idsAfetados,
    produtoIdsPendentes: pendentes,
    detalhesModal,
  };
}

/** Registros pendentes — preparado para múltiplos impactos simultâneos. */
export function listarRegistrosImpactoPendentes(tenantId: string): RegistroImpactoPrecificacao[] {
  return lerRegistros(tenantId)
    .filter((registro) => registro.status === 'pendente')
    .sort((a, b) => b.criadoEm - a.criadoEm);
}

/** Histórico completo (pendentes + resolvidos) — base para evoluções futuras. */
export function listarHistoricoRegistrosImpacto(tenantId: string): RegistroImpactoPrecificacao[] {
  return lerRegistros(tenantId).sort((a, b) => b.criadoEm - a.criadoEm);
}

export function obterRegistroImpactoPorId(
  tenantId: string,
  eventoId: string,
): RegistroImpactoPrecificacao | null {
  return lerRegistros(tenantId).find((registro) => registro.id === eventoId) ?? null;
}

/** Alias legado. */
export function listarEventosImpactoAtivos(tenantId: string): RegistroImpactoPrecificacao[] {
  return listarRegistrosImpactoPendentes(tenantId);
}

export function formatarRotuloOrigemImpacto(tipo: TipoEventoImpactoPrecificacao): string {
  switch (tipo) {
    case 'ingrediente':
      return 'Ingrediente';
    case 'embalagem':
      return 'Embalagem';
    case 'custo-fixo':
      return 'Custo fixo';
    case 'pro-labore':
      return 'Mão de obra';
    case 'rendimento-ficha':
      return 'Rendimento da ficha técnica';
    case 'tempo-producao':
      return 'Tempo de produção';
    case 'taxa-cartao':
      return 'Taxa de cartão';
    case 'ifood':
      return 'Taxa iFood';
    default:
      return 'Origem da alteração';
  }
}

export function formatarVariacaoMargemPontos(variacaoPontos: number | null): string | null {
  if (variacaoPontos === null || Math.abs(variacaoPontos) < EPS_MARGEM) return null;
  const sinal = variacaoPontos > 0 ? '+' : '';
  return `${sinal}${variacaoPontos.toFixed(1).replace('.', ',')} pontos percentuais`;
}

/** @deprecated Use comparação estruturada em ProdutoImpactoDetalhe */
export function formatarVariacaoMargem(
  anterior: number | null,
  atual: number | null,
): string | null {
  if (anterior === null || atual === null) return null;
  const diff = atual - anterior;
  if (Math.abs(diff) < EPS_MARGEM) return null;
  return `margem ${diff < 0 ? 'caiu' : 'subiu'} de ${formatarPorcentagem(anterior)} para ${formatarPorcentagem(atual)} (${formatarVariacaoMargemPontos(diff)})`;
}
