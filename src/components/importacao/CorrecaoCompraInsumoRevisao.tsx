import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import {
  aplicarCorrecaoManualCompra,
  aplicarOpcaoInterpretacaoCompra,
  type OpcaoInterpretacaoCompra,
} from '@/lib/importacao/insumos/interpretarCompraInsumo';
import { aplicarRegistroCorrigidoInsumo } from '@/lib/importacao/validarInsumos';
import { UNIDADES_COMPRA_INGREDIENTE, type UnidadeCompra } from '@/lib/insumos/compraInsumo';
import { formatarMoeda } from '@/lib/formatters';
import { rotuloUnidadeCompra, type RegistroInsumoImportacao } from '@/lib/importacao/tipos/insumos';
import type { LinhaPreVisualizacao } from '@/lib/importacao/tiposImportacao';
import { cn } from '@/lib/utils';

type Props = {
  linha: LinhaPreVisualizacao<RegistroInsumoImportacao>;
  onAtualizar: (linha: LinhaPreVisualizacao<RegistroInsumoImportacao>) => void;
};

function precisaCorrecao(linha: LinhaPreVisualizacao<RegistroInsumoImportacao>): boolean {
  const reg = linha.registro;
  if (!reg) return true;
  // Alinhado à prontidão: compra só está "confirmada" se puder alimentar o preparador
  // (exceto categoria ambígua, tratada em UI própria).
  const interp = reg.interpretacao;
  if (interp && interp.estado !== 'ok') return true;
  if (!(reg.preco > 0) || !(reg.quantidade > 0) || !reg.unidade) return true;
  if (
    !interp &&
    (linha.status === 'valor-invalido' ||
      linha.status === 'unidade-desconhecida' ||
      linha.status === 'campo-faltando')
  ) {
    return true;
  }
  return false;
}

export function CorrecaoCompraInsumoRevisao({ linha, onAtualizar }: Props) {
  const reg = linha.registro;
  if (!reg) return null;

  const interp = reg.interpretacao;
  const resolvida = !precisaCorrecao(linha);
  const [mostrarDetalhe, setMostrarDetalhe] = useState(!resolvida);
  const [modoManual, setModoManual] = useState(false);
  const [precoTxt, setPrecoTxt] = useState(
    reg.preco > 0 ? String(reg.preco).replace('.', ',') : reg.precoBruto || '',
  );
  const [qtdTxt, setQtdTxt] = useState(
    reg.quantidade > 0 ? String(reg.quantidade).replace('.', ',') : reg.quantidadeBruta || '',
  );
  const [unidade, setUnidade] = useState<UnidadeCompra>(reg.unidade || 'g');

  useEffect(() => {
    if (resolvida) {
      const t = window.setTimeout(() => setMostrarDetalhe(false), 400);
      return () => window.clearTimeout(t);
    }
    setMostrarDetalhe(true);
  }, [resolvida, reg.preco, reg.quantidade, reg.unidade]);

  const confirmarOpcao = (opcao: OpcaoInterpretacaoCompra) => {
    const base =
      interp ??
      ({
        estado: 'ambigua' as const,
        quantidade: null,
        unidade: null,
        preco: reg.preco > 0 ? reg.preco : null,
        mensagem: '',
        precoBruto: reg.precoBruto ?? '',
        quantidadeBruta: reg.quantidadeBruta ?? '',
        unidadeCompraBruta: reg.unidadeCompraBruta ?? '',
        unidadeUsoBruta: reg.unidadeUsoBruta ?? '',
      });
    const novaInterp = aplicarOpcaoInterpretacaoCompra(base, opcao);
    const preco = novaInterp.preco ?? reg.preco;
    onAtualizar(
      aplicarRegistroCorrigidoInsumo(linha, {
        preco,
        quantidade: opcao.quantidade,
        unidade: opcao.unidade,
        interpretacao: { ...novaInterp, preco },
      }),
    );
    setModoManual(false);
  };

  const salvarManual = () => {
    const precoNum = Number(String(precoTxt).replace(/\s/g, '').replace(',', '.'));
    const qtdNum = Number(String(qtdTxt).replace(/\s/g, '').replace(',', '.'));
    const base =
      interp ??
      ({
        estado: 'invalida' as const,
        quantidade: null,
        unidade: null,
        preco: null,
        mensagem: '',
        precoBruto: reg.precoBruto ?? '',
        quantidadeBruta: reg.quantidadeBruta ?? '',
        unidadeCompraBruta: reg.unidadeCompraBruta ?? '',
        unidadeUsoBruta: reg.unidadeUsoBruta ?? '',
      });
    const novaInterp = aplicarCorrecaoManualCompra({
      interpretacao: base,
      preco: precoNum,
      quantidade: qtdNum,
      unidade,
    });
    if (novaInterp.estado !== 'ok' || novaInterp.preco == null || novaInterp.quantidade == null) {
      onAtualizar({
        ...linha,
        registro: { ...reg, interpretacao: novaInterp },
        status: 'valor-invalido',
        avisos: [{ codigo: 'valor-invalido', mensagem: novaInterp.mensagem }],
        preparadoNaImportacao: false,
      });
      return;
    }
    onAtualizar(
      aplicarRegistroCorrigidoInsumo(linha, {
        preco: novaInterp.preco,
        quantidade: novaInterp.quantidade,
        unidade: novaInterp.unidade!,
        interpretacao: novaInterp,
      }),
    );
    setModoManual(false);
  };

  if (resolvida && !mostrarDetalhe) {
    return (
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-positive-surface-foreground/25 bg-positive-surface/15 px-2.5 py-2">
        <p className="text-xs text-foreground">
          ✓ Compra confirmada · {reg.quantidade} {rotuloUnidadeCompra(reg.unidade)} ·{' '}
          {formatarMoeda(reg.preco)}
        </p>
        <button
          type="button"
          className="text-xs font-medium text-primary underline-offset-2 hover:underline"
          onClick={() => {
            setMostrarDetalhe(true);
            setModoManual(true);
            setPrecoTxt(String(reg.preco).replace('.', ','));
            setQtdTxt(String(reg.quantidade).replace('.', ','));
            setUnidade(reg.unidade);
          }}
        >
          Editar
        </button>
      </div>
    );
  }

  if (resolvida && !modoManual) {
    return null;
  }

  return (
    <div
      className={cn(
        'mt-2 space-y-2 rounded-md border px-2.5 py-2.5',
        resolvida
          ? 'border-positive-surface-foreground/25 bg-positive-surface/10'
          : 'border-attention-surface-foreground/30 bg-attention-surface/10',
      )}
    >
      <div className="flex items-start gap-2">
        <IconeStatusImportacao nivel={resolvida ? 'ok' : 'atencao'} size={14} />
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-foreground">
            {resolvida ? 'Compra confirmada' : 'Precisamos confirmar os dados de compra'}
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {interp?.mensagem || linha.avisos[0]?.mensagem || 'Revise preço, quantidade e unidade.'}
          </p>
        </div>
      </div>

      <div className="rounded border bg-background/70 px-2 py-1.5 text-[11px] text-muted-foreground space-y-0.5">
        <p className="font-medium text-foreground">Na planilha encontramos:</p>
        {reg.quantidadeBruta ? <p>Quantidade: {reg.quantidadeBruta}</p> : null}
        {reg.unidadeCompraBruta ? <p>Unidade de compra: {reg.unidadeCompraBruta}</p> : null}
        {reg.unidadeUsoBruta ? <p>Unidade de uso: {reg.unidadeUsoBruta}</p> : null}
        <p>
          Preço:{' '}
          {reg.precoBruto
            ? reg.precoBruto
            : reg.preco > 0
              ? formatarMoeda(reg.preco)
              : '(não reconhecido)'}
        </p>
      </div>

      <details className="text-[11px] text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">
          Linha original da planilha
        </summary>
        <div className="mt-1 space-y-0.5 rounded border bg-muted/20 px-2 py-1.5">
          {Object.entries(linha.valoresOriginais).map(([col, val]) => (
            <p key={col}>
              <span className="text-foreground">{col}:</span> {val || '—'}
            </p>
          ))}
        </div>
      </details>

      {!modoManual && interp?.sugestao ? (
        <div className="space-y-2">
          <p className="text-xs text-foreground font-medium">{interp.mensagem}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => confirmarOpcao(interp.sugestao!)}>
              Confirmar
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setModoManual(true)}>
              Corrigir manualmente
            </Button>
          </div>
        </div>
      ) : null}

      {!modoManual && !interp?.sugestao && interp?.opcoes && interp.opcoes.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-foreground">Como devemos interpretar esta compra?</p>
          {interp.opcoes.map((op) => (
            <Button
              key={op.id}
              type="button"
              size="sm"
              variant="outline"
              className="mr-2 mb-1"
              onClick={() => confirmarOpcao(op)}
            >
              {op.rotulo}
            </Button>
          ))}
          <Button type="button" size="sm" variant="ghost" onClick={() => setModoManual(true)}>
            Corrigir manualmente
          </Button>
        </div>
      ) : null}

      {(modoManual || (!interp?.sugestao && (!interp?.opcoes || interp.opcoes.length === 0))) && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-foreground">Corrigir manualmente</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <p className="text-[11px] text-muted-foreground mb-1">Preço pago</p>
              <Input
                value={precoTxt}
                onChange={(e) => setPrecoTxt(e.target.value)}
                placeholder="R$ 0,00"
                className="h-8 text-xs"
              />
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground mb-1">Quantidade comprada</p>
              <Input
                value={qtdTxt}
                onChange={(e) => setQtdTxt(e.target.value)}
                placeholder="0"
                className="h-8 text-xs"
              />
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground mb-1">Unidade</p>
              <Select value={unidade} onValueChange={(v) => setUnidade(v as UnidadeCompra)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UNIDADES_COMPRA_INGREDIENTE.map((u) => (
                    <SelectItem key={u.valor} value={u.valor}>
                      {u.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button type="button" size="sm" onClick={salvarManual}>
            Salvar correção
          </Button>
        </div>
      )}
    </div>
  );
}

export function linhaInsumoPrecisaCorrecaoCompra(
  linha: LinhaPreVisualizacao<RegistroInsumoImportacao>,
): boolean {
  return precisaCorrecao(linha);
}
