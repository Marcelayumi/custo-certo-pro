import { useEffect, useRef, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  AvisoEdicaoPosterior,
  ListaCustosSalvosSessao,
} from '@/components/importacao/assistente/AvisoEdicaoPosterior';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useCustosFixos } from '@/hooks/useCustos';
import {
  AVISO_EDICAO_POSTERIOR_CUSTOS_FIXOS,
  ORIENTACAO_CUSTOS_FIXOS_CORPO,
  ORIENTACAO_CUSTOS_FIXOS_TITULO,
  ORIENTACAO_CUSTOS_FIXOS_TRANQUILIDADE,
} from '@/lib/importacao/assistente/textosOrientacaoConfigPreparacao';

type FaseModalCustosFixos = 'orientacao' | 'formulario';

type ModalConfigCustosFixosProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSalvo: () => void;
  /** Usuário optou por fazer depois — não bloqueia o onboarding. */
  onAdiar?: () => void;
};

/**
 * Mesmo formulário/API do diálogo "Novo Custo Fixo" da tela de Custos,
 * com orientação prévia e cadastro consecutivo de vários custos.
 */
export function ModalConfigCustosFixos({
  open,
  onOpenChange,
  onSalvo,
  onAdiar,
}: ModalConfigCustosFixosProps) {
  const { adicionarAsync } = useCustosFixos();
  const { trabalhaEmCasa } = useConfiguracoesNegocio();
  const [fase, setFase] = useState<FaseModalCustosFixos>('orientacao');
  const [nome, setNome] = useState('');
  const [valor, setValor] = useState(0);
  const [compartilhado, setCompartilhado] = useState(false);
  const [percentual, setPercentual] = useState(100);
  const [salvando, setSalvando] = useState(false);
  const [salvosNaSessao, setSalvosNaSessao] = useState<string[]>([]);
  const [aguardandoProximo, setAguardandoProximo] = useState(false);
  const salvandoRef = useRef(false);

  const resetFormulario = () => {
    setNome('');
    setValor(0);
    setCompartilhado(false);
    setPercentual(100);
  };

  const resetTudo = () => {
    resetFormulario();
    setFase('orientacao');
    setSalvosNaSessao([]);
    setAguardandoProximo(false);
    salvandoRef.current = false;
  };

  useEffect(() => {
    if (open) {
      setFase('orientacao');
      resetFormulario();
      setSalvosNaSessao([]);
      setAguardandoProximo(false);
      salvandoRef.current = false;
    }
  }, [open]);

  const fechar = (v: boolean) => {
    if (!v) resetTudo();
    onOpenChange(v);
  };

  const fazerDepois = () => {
    onAdiar?.();
    fechar(false);
  };

  const cadastrarAgora = () => {
    setFase('formulario');
    setAguardandoProximo(false);
  };

  const cadastrarOutro = () => {
    resetFormulario();
    setAguardandoProximo(false);
  };

  const concluir = () => {
    if (salvosNaSessao.length > 0) {
      onSalvo();
    }
    fechar(false);
  };

  const salvar = async () => {
    if (salvandoRef.current) return;
    if (!nome.trim()) {
      toast.error('Informe o nome do custo fixo.');
      return;
    }
    if (valor <= 0) {
      toast.error('Informe o valor mensal do custo fixo.');
      return;
    }

    salvandoRef.current = true;
    setSalvando(true);
    const nomeSalvo = nome.trim();
    try {
      await adicionarAsync({
        nome: nomeSalvo,
        valor,
        compartilhado: trabalhaEmCasa && compartilhado,
        percentual_negocio: compartilhado ? percentual : 100,
      });
      setSalvosNaSessao((prev) => [...prev, nomeSalvo]);
      resetFormulario();
      setAguardandoProximo(true);
      onSalvo();
      toast.success(`${nomeSalvo} cadastrado.`);
    } catch {
      // toast no hook
    } finally {
      salvandoRef.current = false;
      setSalvando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={fechar}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md bg-card">
        {fase === 'orientacao' ? (
          <>
            <DialogHeader>
              <DialogTitle>{ORIENTACAO_CUSTOS_FIXOS_TITULO}</DialogTitle>
              <DialogDescription>{ORIENTACAO_CUSTOS_FIXOS_CORPO}</DialogDescription>
            </DialogHeader>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {ORIENTACAO_CUSTOS_FIXOS_TRANQUILIDADE}
            </p>
            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={fazerDepois}>
                Fazer depois
              </Button>
              <Button type="button" onClick={cadastrarAgora}>
                Cadastrar agora
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Configurar custos fixos</DialogTitle>
              <DialogDescription>
                Cadastre um custo mensal do negócio (aluguel, energia, internet…). Você pode
                adicionar quantos precisar nesta etapa.
              </DialogDescription>
            </DialogHeader>

            <ListaCustosSalvosSessao nomes={salvosNaSessao} />

            {aguardandoProximo ? (
              <div className="space-y-3 py-1">
                <p className="text-sm text-positive-surface-foreground">
                  Custo salvo. Deseja cadastrar outro?
                </p>
                <AvisoEdicaoPosterior>{AVISO_EDICAO_POSTERIOR_CUSTOS_FIXOS}</AvisoEdicaoPosterior>
                <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
                  <Button type="button" variant="outline" onClick={cadastrarOutro}>
                    <Plus size={14} className="mr-1" />
                    Cadastrar outro custo
                  </Button>
                  <Button type="button" onClick={concluir}>
                    Concluir
                  </Button>
                </DialogFooter>
              </div>
            ) : (
              <>
                <div className="space-y-4 py-1">
                  <div>
                    <Label className="input-label">Nome</Label>
                    <Input
                      placeholder="Ex: Contador, Energia, Aluguel"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div>
                    <Label className="input-label">Valor mensal</Label>
                    <InputMoeda value={valor} onChange={setValor} className="bg-background" />
                  </div>
                  {trabalhaEmCasa ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={compartilhado}
                          onCheckedChange={(checked) => {
                            setCompartilhado(checked);
                            if (checked && percentual === 100) setPercentual(50);
                          }}
                        />
                        <span className="text-sm">Uso compartilhado com a residência</span>
                      </div>
                      {compartilhado ? (
                        <div className="flex items-center gap-2 pl-1">
                          <Input
                            type="number"
                            value={percentual}
                            onChange={(e) => setPercentual(Number(e.target.value))}
                            className="w-20 bg-background text-sm"
                            min={1}
                            max={100}
                          />
                          <span className="text-xs text-muted-foreground">% para o negócio</span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <AvisoEdicaoPosterior>{AVISO_EDICAO_POSTERIOR_CUSTOS_FIXOS}</AvisoEdicaoPosterior>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fechar(false)}
                    disabled={salvando}
                  >
                    {salvosNaSessao.length > 0 ? 'Concluir' : 'Cancelar'}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void salvar()}
                    disabled={salvando || !nome.trim() || valor <= 0}
                  >
                    {salvando ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Salvando…
                      </>
                    ) : (
                      'Salvar'
                    )}
                  </Button>
                </DialogFooter>
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
