import { useEffect, useState } from 'react';
import { ArrowDown, Check, ChevronDown, RotateCcw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AssistenteImportacao } from '@/components/importacao/AssistenteImportacao';
import {
  IconeStatusImportacao,
  classeTextoStatusImportacao,
  type NivelStatusImportacao,
} from '@/components/importacao/IconeStatusImportacao';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { CorrecaoInteligente } from '@/lib/importacao/correcoesInteligentes';
import {
  agruparPendenciasPorReceita,
  ehCorrecaoAutomatica,
  montarResumoAcoesCorrecoes,
  resumirCorrecoes,
  rotuloUnidadeExibicao,
  tituloPendenciaCurto,
  type FontePlanilhaCorrecoes,
  type GrupoReceitaPendencias,
  type ItemReceitaResumo,
} from '@/lib/importacao/correcoesInteligentes';
import { ConquistasImportacao } from '@/components/importacao/onboarding/ConquistasImportacao';
import { MENSAGENS_ASSISTENTE_ETAPA } from '@/components/importacao/onboarding/mensagensOnboardingImportacao';
import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';
import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';
import { cn } from '@/lib/utils';

const UNIDADES_OPCOES: UnidadeCompra[] = ['g', 'kg', 'ml', 'L', 'unidade', 'mm', 'cm', 'm'];

type CorrecoesInteligentesEtapaProps = {
  correcoes: CorrecaoInteligente[];
  mapeamento?: MapeamentoColunas;
  fontesPlanilha?: FontePlanilhaCorrecoes[];
  onAceitar: (id: string) => void;
  onRestaurar: (id: string) => void;
  onEscolherUnidade: (id: string, unidade: UnidadeCompra) => void;
  onVoltar: () => void;
  onContinuar: () => void;
  podeContinuar: boolean;
};

type ItemReceitaExibicao = ItemReceitaResumo & {
  resolvido: boolean;
  quantidadeExibicao: string;
  unidadeExibicao: string;
};

function pendenciaResolvida(c: CorrecaoInteligente): boolean {
  if (c.tipo === 'unidade-escolha') return !!c.unidadeEscolhida;
  // Quantidade inválida/vazia ainda não se corrige nesta etapa — permanece pendente.
  return false;
}

function nivelPendencia(c: CorrecaoInteligente): NivelStatusImportacao {
  if (pendenciaResolvida(c)) return 'ok';
  if (c.tipo === 'quantidade-vazia' || c.tipo === 'quantidade-invalida') return 'bloqueio';
  return 'atencao';
}

function ingredientesComFeedback(
  ingredientes: ItemReceitaResumo[],
  pendencias: CorrecaoInteligente[],
): ItemReceitaExibicao[] {
  return ingredientes.map((item) => {
    const daLinha = pendencias.filter(
      (p) => (p.detalhe?.indiceLinha ?? p.patches[0]?.indiceLinha) === item.indiceLinha,
    );
    const und = daLinha.find((p) => p.tipo === 'unidade-escolha');
    const qtd = daLinha.find(
      (p) => p.tipo === 'quantidade-vazia' || p.tipo === 'quantidade-invalida',
    );

    const unidadeResolvida = !!und?.unidadeEscolhida;
    const aindaProblemaQtd = !!qtd;
    const aindaProblemaUnd = !!und && !unidadeResolvida;
    const resolvido = daLinha.length > 0 && !aindaProblemaUnd && !aindaProblemaQtd;

    return {
      ...item,
      problematico: aindaProblemaUnd || aindaProblemaQtd,
      problemaUnidade: aindaProblemaUnd,
      problemaQuantidade: aindaProblemaQtd,
      resolvido,
      quantidadeExibicao: aindaProblemaQtd ? '?' : item.quantidade || '—',
      unidadeExibicao: unidadeResolvida
        ? rotuloUnidadeExibicao(und!.unidadeEscolhida!)
        : aindaProblemaUnd
          ? '?'
          : item.unidade || '—',
    };
  });
}

function LinhaStatus({
  nivel,
  texto,
}: {
  nivel: NivelStatusImportacao;
  texto: string;
}) {
  return (
    <p className={cn('flex items-center gap-1.5 text-sm', classeTextoStatusImportacao(nivel))}>
      <IconeStatusImportacao nivel={nivel} size={14} />
      <span>{texto}</span>
    </p>
  );
}

function LinhaOriginalCompacta({ correcao }: { correcao: CorrecaoInteligente }) {
  const d = correcao.detalhe;
  if (!d) return null;

  return (
    <div className="rounded-md border bg-muted/40 px-3 py-2.5 font-mono text-xs leading-relaxed text-foreground/90">
      <p className="mb-1.5 font-sans text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        Linha original da planilha
      </p>
      <p>
        <span className="text-muted-foreground">Ingrediente:</span> {d.ingrediente || '—'}
      </p>
      <p>
        <span className="text-muted-foreground">Quantidade:</span> {d.quantidade || '(vazio)'}
      </p>
      <p>
        <span className="text-muted-foreground">Unidade:</span> {d.unidade || '(vazio)'}
      </p>
    </div>
  );
}

function ListaIngredientesReceita({
  itens,
  defaultOpen = true,
}: {
  itens: ItemReceitaExibicao[];
  defaultOpen?: boolean;
}) {
  const [aberto, setAberto] = useState(defaultOpen);
  if (itens.length === 0) return null;

  return (
    <Collapsible open={aberto} onOpenChange={setAberto}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronDown
            size={14}
            className={cn('shrink-0 transition-transform', !aberto && '-rotate-90')}
          />
          Ingredientes desta receita
          <span className="font-normal">({itens.length})</span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">
        <ul className="space-y-1.5">
          {itens.map((item) => (
            <li
              key={`${item.indiceLinha}-${item.ingrediente}`}
              className={cn(
                'flex items-center justify-between gap-3 rounded-md px-2.5 py-2 text-sm transition-colors',
                item.probleatico &&
                  'border-l-[3px] border-l-attention-surface-foreground/70 bg-attention-surface/30 font-medium text-attention-surface-foreground',
                item.resolvido &&
                  'border-l-[3px] border-l-positive-surface-foreground/60 bg-positive-surface/20 text-positive-surface-foreground',
                !item.probleatico && !item.resolvido && 'px-2.5 text-muted-foreground',
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {item.probleatico ? <IconeStatusImportacao nivel="atencao" size={13} /> : null}
                {item.resolvido ? <IconeStatusImportacao nivel="ok" size={13} /> : null}
                <span className="truncate">{item.ingrediente}</span>
              </span>
              <span
                className={cn(
                  'shrink-0 tabular-nums text-xs',
                  item.probleatico && 'font-semibold',
                  item.resolvido && 'font-semibold',
                )}
              >
                {item.quantidadeExibicao} {item.unidadeExibicao}
              </span>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

function PendenciaManualItem({
  correcao,
  onEscolherUnidade,
}: {
  correcao: CorrecaoInteligente;
  onEscolherUnidade: (id: string, unidade: UnidadeCompra) => void;
}) {
  const resolvida = pendenciaResolvida(correcao);
  const nivel = nivelPendencia(correcao);
  const [mostrarDetalhe, setMostrarDetalhe] = useState(!resolvida);

  useEffect(() => {
    if (resolvida) {
      const t = window.setTimeout(() => setMostrarDetalhe(false), 450);
      return () => window.clearTimeout(t);
    }
    setMostrarDetalhe(true);
  }, [resolvida, correcao.unidadeEscolhida, correcao.valorCorrigidoExibicao]);

  if (resolvida && !mostrarDetalhe) {
    return (
      <div className="animate-in fade-in-0 zoom-in-95 flex flex-wrap items-center justify-between gap-2 rounded-md border border-positive-surface-foreground/25 bg-positive-surface/20 px-3 py-2.5 duration-300">
        <LinhaStatus
          nivel="ok"
          texto={`Pendência resolvida · ${correcao.detalhe?.ingrediente || tituloPendenciaCurto(correcao)} → ${correcao.valorCorrigidoExibicao}`}
        />
        <button
          type="button"
          className="text-xs font-medium text-primary underline-offset-2 hover:underline"
          onClick={() => setMostrarDetalhe(true)}
        >
          Editar
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'space-y-3 rounded-md border px-3 py-3 transition-all duration-300',
        resolvida
          ? 'border-positive-surface-foreground/25 bg-positive-surface/15'
          : 'border-attention-surface-foreground/20 bg-background',
      )}
    >
      {/* Qual erro aconteceu */}
      <div className="space-y-1">
        <LinhaStatus nivel={nivel} texto={tituloPendenciaCurto(correcao)} />
        <p className="pl-5 text-sm text-foreground">{correcao.titulo}</p>
        {correcao.detalhe?.ingrediente ? (
          <p className="pl-5 text-xs text-muted-foreground">
            Ingrediente:{' '}
            <span className="font-medium text-foreground">{correcao.detalhe.ingrediente}</span>
          </p>
        ) : null}
      </div>

      {/* Valor encontrado */}
      <div className="pl-5">
        <p className="text-xs text-muted-foreground">
          Valor original encontrado:{' '}
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
            "{correcao.valorOriginal}"
          </span>
          {correcao.detalhe?.quantidade && correcao.tipo === 'unidade-escolha' ? (
            <>
              {' '}
              · Quantidade:{' '}
              <span className="font-medium text-foreground">{correcao.detalhe.quantidade}</span>
            </>
          ) : null}
        </p>
      </div>

      {/* Linha original */}
      <LinhaOriginalCompacta correcao={correcao} />

      {/* Correção */}
      {correcao.tipo === 'unidade-escolha' ? (
        <div className="space-y-1.5 max-w-xs">
          {resolvida && correcao.unidadeEscolhida ? (
            <p className="text-xs text-muted-foreground">
              Correção atual:{' '}
              <span className="font-medium text-foreground">
                {rotuloUnidadeExibicao(correcao.unidadeEscolhida)}
              </span>
            </p>
          ) : null}
          <p className="text-xs font-medium text-foreground">
            {resolvida ? 'Alterar para' : 'Selecione a unidade correta'}
          </p>
          <Select
            value={correcao.unidadeEscolhida}
            onValueChange={(v) => onEscolherUnidade(correcao.id, v as UnidadeCompra)}
          >
            <SelectTrigger aria-label="Escolher unidade">
              <SelectValue placeholder="Escolha uma unidade" />
            </SelectTrigger>
            <SelectContent>
              {UNIDADES_OPCOES.map((u) => (
                <SelectItem key={u} value={u}>
                  {rotuloUnidadeExibicao(u)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground leading-relaxed">
          Esta quantidade será revisada na próxima etapa. Aqui o foco é localizar o item.
        </p>
      )}

      {resolvida ? (
        <LinhaStatus nivel="ok" texto="Pendência resolvida" />
      ) : null}
    </div>
  );
}

function CardReceitaPendencias({
  grupo,
  onEscolherUnidade,
}: {
  grupo: GrupoReceitaPendencias;
  onEscolherUnidade: (id: string, unidade: UnidadeCompra) => void;
}) {
  const total = grupo.pendencias.length;
  const resolvidas = grupo.pendencias.filter(pendenciaResolvida).length;
  const restantes = total - resolvidas;
  const itens = ingredientesComFeedback(grupo.ingredientes, grupo.pendencias);
  const reconhecidos = Math.max(0, itens.length - restantes);
  const tudoResolvido = restantes === 0;

  return (
    <div
      className={cn(
        'space-y-4 rounded-lg border px-4 py-4 transition-colors',
        tudoResolvido
          ? 'border-positive-surface-foreground/30 bg-positive-surface/15'
          : 'border-attention-surface-foreground/30 bg-attention-surface/10',
      )}
    >
      {/* Receita + progresso */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Receita
          </p>
          <p className="truncate text-base font-semibold text-foreground">{grupo.produto}</p>
          <p className="text-xs text-muted-foreground">
            Ações ·{' '}
            {tudoResolvido
              ? '0 ações restantes'
              : `${resolvidas} de ${total} resolvida${resolvidas === 1 ? '' : 's'}`}
          </p>
        </div>
        <IconeStatusImportacao nivel={tudoResolvido ? 'ok' : 'atencao'} size={16} />
      </div>

      {/* Resumo */}
      <div className="space-y-1 rounded-md border bg-background/70 px-3 py-2.5">
        {tudoResolvido ? (
          <>
            <LinhaStatus
              nivel="ok"
              texto={
                itens.length === 1
                  ? '1 ingrediente válido'
                  : `${itens.length} ingredientes válidos`
              }
            />
            <LinhaStatus nivel="ok" texto="Nenhuma pendência restante." />
          </>
        ) : (
          <>
            {reconhecidos > 0 ? (
              <LinhaStatus
                nivel="ok"
                texto={
                  reconhecidos === 1
                    ? '1 ingrediente reconhecido'
                    : `${reconhecidos} ingredientes reconhecidos`
                }
              />
            ) : null}
            <LinhaStatus
              nivel="atencao"
              texto={
                restantes === 1
                  ? '1 ingrediente precisa da sua confirmação'
                  : `${restantes} ingredientes precisam da sua confirmação`
              }
            />
          </>
        )}
      </div>

      {/* Pendências */}
      {!tudoResolvido || resolvidas > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Ações necessárias
          </p>
          <div className="space-y-3">
            {grupo.pendencias.map((p) => (
              <PendenciaManualItem
                key={p.id}
                correcao={p}
                onEscolherUnidade={onEscolherUnidade}
              />
            ))}
          </div>
        </div>
      ) : null}

      {/* Lista completa */}
      <ListaIngredientesReceita itens={itens} />
    </div>
  );
}

function CardCorrecaoAutomatica({
  correcao,
  onAceitar,
  onRestaurar,
}: {
  correcao: CorrecaoInteligente;
  onAceitar: (id: string) => void;
  onRestaurar: (id: string) => void;
}) {
  const resolvida = correcao.estado === 'aceita';
  const restaurada = correcao.estado === 'restaurada';
  const pendenteBaixa = correcao.confianca === 'baixa' && correcao.estado === 'pendente';

  return (
    <div
      className={cn(
        'space-y-3 rounded-lg border px-4 py-3',
        resolvida && 'border-positive-surface-foreground/25 bg-positive-surface/20',
        pendenteBaixa && 'border-attention-surface-foreground/30 bg-attention-surface/15',
        restaurada && 'border-muted bg-muted/20 opacity-80',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p
            className={cn(
              'flex items-center gap-1.5 text-sm font-medium',
              classeTextoStatusImportacao(
                pendenteBaixa ? 'atencao' : resolvida ? 'ok' : 'atencao',
              ),
            )}
          >
            <IconeStatusImportacao
              nivel={pendenteBaixa ? 'atencao' : resolvida ? 'ok' : 'atencao'}
            />
            <span>{correcao.titulo}</span>
          </p>
          {correcao.detalhe?.produto || correcao.detalhe?.ingrediente ? (
            <p className="truncate text-xs text-muted-foreground">
              {[correcao.detalhe.produto, correcao.detalhe.ingrediente]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ) : correcao.contexto ? (
            <p className="truncate text-xs text-muted-foreground">{correcao.contexto}</p>
          ) : null}
        </div>
        {!pendenteBaixa ? (
          <div className="flex shrink-0 gap-1">
            {restaurada || correcao.estado === 'pendente' ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1"
                onClick={() => onAceitar(correcao.id)}
              >
                <Check size={14} />
                Aceitar
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 gap-1 text-muted-foreground"
                onClick={() => onRestaurar(correcao.id)}
              >
                <RotateCcw size={14} />
                Restaurar
              </Button>
            )}
          </div>
        ) : null}
      </div>

      <div className="flex flex-col items-start gap-1 pl-5 text-sm">
        <span className="text-muted-foreground line-through decoration-muted-foreground/60">
          {correcao.valorOriginal}
        </span>
        <ArrowDown size={14} className="text-muted-foreground" aria-hidden />
        <span className="font-semibold text-foreground">{correcao.valorCorrigidoExibicao}</span>
      </div>
    </div>
  );
}

export function CorrecoesInteligentesEtapa({
  correcoes,
  mapeamento = {},
  fontesPlanilha = [],
  onAceitar,
  onRestaurar,
  onEscolherUnidade,
  onVoltar,
  onContinuar,
  podeContinuar,
}: CorrecoesInteligentesEtapaProps) {
  const resumo = resumirCorrecoes(correcoes);
  const acoes = montarResumoAcoesCorrecoes(correcoes);
  const automaticas = correcoes.filter(ehCorrecaoAutomatica);
  const gruposManuais = agruparPendenciasPorReceita({
    correcoes,
    mapeamento,
    fontes: fontesPlanilha,
  });

  return (
    <div className="space-y-5">
      <AssistenteImportacao
        semantico={gruposManuais.length > 0 || acoes.totalAcoes > 0 ? 'attention' : 'positive'}
        mensagem={
          resumo.totalInconsistencias === 0
            ? [
                'Não encontrei inconsistências estruturais.',
                'Pode seguir para a revisão.',
              ]
            : MENSAGENS_ASSISTENTE_ETAPA.correcoes
        }
      />

      {acoes.totalAcoes > 0 ? (
        <div className="rounded-lg border border-attention-surface-foreground/30 bg-attention-surface/15 px-4 py-3 space-y-2">
          <p className="text-sm font-semibold text-foreground">
            {acoes.totalAcoes === 1
              ? '1 ação necessária'
              : `${acoes.totalAcoes} ações necessárias`}
          </p>
          <ul className="space-y-1 text-sm text-attention-surface-foreground">
            {acoes.unidades > 0 ? (
              <li className="flex items-center gap-1.5">
                <IconeStatusImportacao nivel="atencao" size={14} />
                {acoes.unidades === 1 ? '1 unidade' : `${acoes.unidades} unidades`}
              </li>
            ) : null}
            {acoes.ingredientesAfetados > 0 ? (
              <li className="flex items-center gap-1.5">
                <IconeStatusImportacao nivel="atencao" size={14} />
                {acoes.ingredientesAfetados === 1
                  ? '1 ingrediente'
                  : `${acoes.ingredientesAfetados} ingredientes`}
              </li>
            ) : null}
            {acoes.quantidades > 0 ? (
              <li className="flex items-center gap-1.5">
                <IconeStatusImportacao nivel="bloqueio" size={14} />
                {acoes.quantidades === 1
                  ? '1 quantidade'
                  : `${acoes.quantidades} quantidades`}
              </li>
            ) : null}
            {acoes.conversoes > 0 ? (
              <li className="flex items-center gap-1.5">
                <IconeStatusImportacao nivel="atencao" size={14} />
                {acoes.conversoes === 1 ? '1 conversão' : `${acoes.conversoes} conversões`}
              </li>
            ) : null}
          </ul>
          <p className="text-xs text-muted-foreground">
            Antes de importar, faça apenas isto — depois avance para a revisão.
          </p>
        </div>
      ) : null}

      <ConquistasImportacao
        itens={[
          ...(resumo.corrigidasAutomaticamente > 0
            ? [
                {
                  id: 'auto',
                  texto: `${resumo.corrigidasAutomaticamente} correções automáticas`,
                },
              ]
            : []),
          ...(gruposManuais.length > 0
            ? [
                {
                  id: 'manual',
                  texto: `${gruposManuais.length} receita${gruposManuais.length === 1 ? '' : 's'} com confirmação pendente`,
                },
              ]
            : []),
        ]}
      />

      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 shrink-0 text-primary" size={20} />
        <div>
          <h3 className="text-base font-semibold text-foreground">Correções Inteligentes</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Foque no que ainda precisa de você. O restante já foi organizado.
          </p>
        </div>
      </div>

      {gruposManuais.length > 0 ? (
        <section className="space-y-3">
          <div className="space-y-1">
            <h4 className="text-sm font-medium text-foreground">Resolver agora</h4>
            <p className="text-xs text-muted-foreground">
              Corrija sem voltar à planilha — o contexto da receita está aqui.
            </p>
          </div>
          <div className="space-y-3">
            {gruposManuais.map((grupo) => (
              <CardReceitaPendencias
                key={grupo.chave}
                grupo={grupo}
                onEscolherUnidade={onEscolherUnidade}
              />
            ))}
          </div>
        </section>
      ) : null}

      {automaticas.length > 0 ? (
        <Collapsible defaultOpen={gruposManuais.length === 0}>
          <section className="space-y-3">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <ChevronDown size={16} className="shrink-0" />
                Corrigimos automaticamente
                <span className="font-normal">({automaticas.length})</span>
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="space-y-2 pt-1">
                {automaticas.map((c) => (
                  <CardCorrecaoAutomatica
                    key={c.id}
                    correcao={c}
                    onAceitar={onAceitar}
                    onRestaurar={onRestaurar}
                  />
                ))}
              </div>
            </CollapsibleContent>
          </section>
        </Collapsible>
      ) : null}

      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="outline" onClick={onVoltar}>
          Voltar
        </Button>
        <Button type="button" onClick={onContinuar} disabled={!podeContinuar}>
          Continuar para revisão
        </Button>
      </div>
      {!podeContinuar ? (
        <p className="text-right text-xs text-attention-surface-foreground">
          Escolha uma unidade para cada item marcado antes de continuar.
        </p>
      ) : null}
    </div>
  );
}
