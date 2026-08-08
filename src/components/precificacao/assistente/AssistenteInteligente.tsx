import { useMemo, useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import type {
  AcaoAssistenteTipo,
  ResumoAssistentePrecificacao,
} from '@/lib/precificacao/assistentePrecificacao';
import { temPendenciasPortfolio } from '@/lib/precificacao/assistentePrecificacao';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ModalPendenciasAssistente } from '@/components/precificacao/assistente/ModalPendenciasAssistente';
import {
  CLASSE_TITULO_SECAO_PRECIFICACAO,
  type PendenciaAssistentePrecificacao,
} from '@/lib/precificacao/painelPrecificacao';
import {
  MENSAGEM_RESUMO_ASSISTENTE,
  ROTULO_CTA_RESOLVER,
} from '@/lib/assistente/assistenteNomenclatura';
import { cn } from '@/lib/utils';

function pluralProduto(quantidade: number): string {
  return quantidade === 1 ? 'produto' : 'produtos';
}

type CategoriaIndicadorAssistente = {
  pendencia: PendenciaAssistentePrecificacao;
  obterQuantidade: (resumo: ResumoAssistentePrecificacao) => number;
  formatarTexto: (quantidade: number) => string;
};

/** Ordem: Crítico → Atenção. Só itens com quantidade > 0 entram no card. */
const CATEGORIAS_INDICADOR_ASSISTENTE: CategoriaIndicadorAssistente[] = [
  {
    pendencia: 'prejuizo',
    obterQuantidade: (resumo) => resumo.comPrejuizo,
    formatarTexto: (quantidade) =>
      `${quantidade} ${pluralProduto(quantidade)} com prejuízo`,
  },
  {
    pendencia: 'margem-baixa',
    obterQuantidade: (resumo) => resumo.margemBaixa,
    formatarTexto: (quantidade) =>
      `${quantidade} ${pluralProduto(quantidade)} com margem baixa`,
  },
  {
    pendencia: 'sem-preco',
    obterQuantidade: (resumo) => resumo.semPreco,
    formatarTexto: (quantidade) => `${quantidade} ${pluralProduto(quantidade)} sem preço`,
  },
  {
    pendencia: 'sem-ficha',
    obterQuantidade: (resumo) => resumo.semFicha,
    formatarTexto: (quantidade) =>
      `${quantidade} ${pluralProduto(quantidade)} sem ficha técnica`,
  },
  {
    pendencia: 'custo-desatualizado',
    obterQuantidade: (resumo) => resumo.custoDesatualizado,
    formatarTexto: (quantidade) =>
      `${quantidade} ${pluralProduto(quantidade)} com custos desatualizados`,
  },
  {
    pendencia: 'sem-tempo',
    obterQuantidade: (resumo) => resumo.semTempoProducao,
    formatarTexto: (quantidade) =>
      `${quantidade} ${pluralProduto(quantidade)} sem tempo de produção`,
  },
];

type IndicadorResumoAssistente = {
  pendencia: PendenciaAssistentePrecificacao;
  texto: string;
};

type AssistenteInteligenteProps = {
  resumo: ResumoAssistentePrecificacao;
  onAcao: (acao: AcaoAssistenteTipo) => void;
  /** Mensagem temporária quando a navegação veio de outro contexto (ex.: Dashboard). */
  mensagemContexto?: string | null;
  /** Pendência a destacar temporariamente na lista de bullets. */
  pendenciaDestacada?: PendenciaAssistentePrecificacao | null;
  className?: string;
};

export function AssistenteInteligente({
  resumo,
  onAcao,
  mensagemContexto,
  pendenciaDestacada,
  className,
}: AssistenteInteligenteProps) {
  const [modalAberto, setModalAberto] = useState(false);
  const possuiPendencias = temPendenciasPortfolio(resumo);

  const indicadoresResumo = useMemo<IndicadorResumoAssistente[]>(
    () =>
      CATEGORIAS_INDICADOR_ASSISTENTE.flatMap((categoria) => {
        const quantidade = categoria.obterQuantidade(resumo);
        if (quantidade <= 0) return [];
        return [
          {
            pendencia: categoria.pendencia,
            texto: categoria.formatarTexto(quantidade),
          },
        ];
      }),
    [resumo],
  );

  const semantico = possuiPendencias ? 'attention' : 'positive';
  const Icone = semantico === 'positive' ? CheckCircle2 : Sparkles;

  const estilos = {
    positive: 'border-positive-surface-foreground/30 bg-positive-surface/40',
    attention: 'border-attention-surface-foreground/30 bg-attention-surface/40',
  } as const;

  return (
    <>
      <Card className={cn('shadow-sm', estilos[semantico], className)}>
        <CardContent className="px-5 py-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-background/80">
              <Icone
                size={20}
                className={cn(
                  semantico === 'positive' ? 'text-positive-surface-foreground' : 'text-primary',
                )}
                aria-hidden
              />
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div className="space-y-1">
                <h2 className={CLASSE_TITULO_SECAO_PRECIFICACAO}>Assistente Inteligente</h2>
                {mensagemContexto ? (
                  <p className="text-sm font-medium leading-relaxed text-attention-surface-foreground">
                    {mensagemContexto}
                  </p>
                ) : null}
                {possuiPendencias ? (
                  <p className="text-sm leading-relaxed text-foreground">
                    {resumo.comPrejuizo > 0
                      ? MENSAGEM_RESUMO_ASSISTENTE.critico
                      : MENSAGEM_RESUMO_ASSISTENTE.atencao}
                  </p>
                ) : (
                  <p className="text-sm leading-relaxed text-foreground">
                    {MENSAGEM_RESUMO_ASSISTENTE.excelente}
                  </p>
                )}
              </div>

              {indicadoresResumo.length > 0 ? (
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {indicadoresResumo.map((item) => {
                    const destacado = pendenciaDestacada === item.pendencia;
                    return (
                      <li key={item.pendencia}>
                        <div
                          className={cn(
                            'flex gap-2 rounded-md px-1 py-0.5',
                            destacado &&
                              'bg-attention-surface/70 text-attention-surface-foreground ring-1 ring-attention-surface-foreground/35',
                          )}
                        >
                          <span aria-hidden>•</span>
                          <span className={destacado ? 'font-medium' : undefined}>{item.texto}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              {possuiPendencias ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-background/80"
                  onClick={() => setModalAberto(true)}
                >
                  {ROTULO_CTA_RESOLVER}
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <ModalPendenciasAssistente
        aberto={modalAberto}
        onAbertoChange={setModalAberto}
        resumo={resumo}
        onAcao={onAcao}
      />
    </>
  );
}
