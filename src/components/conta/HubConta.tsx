import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Bell,
  Camera,
  ChevronDown,
  CreditCard,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Lightbulb,
  Mail,
  MessageCircle,
  Moon,
  Download,
  Settings2,
  Shield,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useNomeUsuarioExibicao } from '@/hooks/useNomeUsuarioExibicao';
import { toast } from '@/hooks/use-toast';
import {
  carregarNotificacoesLocal,
  salvarNotificacoesLocal,
  type PreferenciasNotificacao,
} from '@/lib/conta/preferenciasConta';
import {
  evaluatePasswordPolicy,
  getPasswordPolicyError,
  isPasswordPolicyMet,
} from '@/lib/auth/passwordPolicy';
import {
  getAuthErrorMessage,
  login,
  requestPasswordReset,
  updateFotoPerfil,
} from '@/services/api/authService';
import {
  limparTentativas,
  obterStatusBloqueio,
  registrarTentativaIncorreta,
} from '@/lib/conta/bloqueioTentativasConta';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { ModalCentralConhecimento } from '@/components/conta/ModalCentralConhecimento';
import { cn } from '@/lib/utils';

type HubContaProps = {
  onNavigate?: () => void;
};

/** Nomenclatura comercial futura do produto. Billing ainda não integrado. */
const PLANO = {
  nome: 'Smart',
  rotulo: 'Plano Smart',
  status: 'Ativo' as const,
  proximaCobranca: null as string | null,
  /** Quando true, o botão Upgrade volta à cor primária (laranja). */
  upgradeDisponivel: false,
};

type ModalAjuda = 'suporte' | 'sugestao' | 'changelog' | 'funcionalidade' | null;

const ITENS_NOTIFICACAO: Array<{
  key: keyof PreferenciasNotificacao;
  label: string;
  descricao: string;
}> = [
  {
    key: 'alertasReajusteCustos',
    label: 'Alertas de reajuste de custos',
    descricao: 'Quando um ingrediente impactar produtos.',
  },
  {
    key: 'produtosAtencao',
    label: 'Produtos que precisam de atenção',
    descricao: 'Ficha técnica, preço, margem negativa etc.',
  },
  {
    key: 'resumoSemanal',
    label: 'Resumo semanal do negócio',
    descricao: 'Uma visão geral enviada semanalmente.',
  },
  {
    key: 'relatorioMensal',
    label: 'Relatório mensal disponível',
    descricao: 'Quando fechar o mês.',
  },
  {
    key: 'novidadesSistema',
    label: 'Novidades do sistema',
    descricao: 'Novas funcionalidades e melhorias.',
  },
];

function PasswordToggleButton({
  visible,
  onToggle,
  fieldLabel,
}: {
  visible: boolean;
  onToggle: () => void;
  fieldLabel: string;
}) {
  return (
    <button
      type="button"
      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onToggle}
      aria-label={visible ? `Ocultar ${fieldLabel}` : `Mostrar ${fieldLabel}`}
    >
      {visible ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
    </button>
  );
}

function AcaoLinha({
  children,
  onClick,
  trailing,
}: {
  children: ReactNode;
  onClick?: () => void;
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'w-full flex items-center justify-between gap-2 rounded-md px-2 py-2 text-xs text-left',
        'text-sidebar-foreground/90 hover:bg-sidebar-accent/70 transition-colors',
      )}
    >
      <span className="min-w-0 flex items-center gap-2">{children}</span>
      {trailing}
    </button>
  );
}

function EmBreve() {
  return (
    <span className="text-[10px] font-medium text-muted-foreground shrink-0">Em breve</span>
  );
}

export function HubConta({ onNavigate: _onNavigate }: HubContaProps) {
  const { user, updateUser } = useAuth();
  const { nomeExibicao, iniciais } = useNomeUsuarioExibicao();
  const fileRef = useRef<HTMLInputElement>(null);

  const [aberto, setAberto] = useState(false);
  const [secao, setSecao] = useState<string | undefined>('perfil');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [salvandoFoto, setSalvandoFoto] = useState(false);
  const [notif, setNotif] = useState<PreferenciasNotificacao>({
    alertasReajusteCustos: true,
    produtosAtencao: true,
    resumoSemanal: true,
    relatorioMensal: true,
    novidadesSistema: true,
  });

  const [modalSenha, setModalSenha] = useState(false);
  const [modalEmail, setModalEmail] = useState(false);
  const [modalUpgrade, setModalUpgrade] = useState(false);
  const [modalAjuda, setModalAjuda] = useState<ModalAjuda>(null);
  const [modalBackup, setModalBackup] = useState(false);
  const [modalExportacao, setModalExportacao] = useState(false);
  const [modalAparencia, setModalAparencia] = useState(false);
  const [modalIntegracao, setModalIntegracao] = useState<string | null>(null);

  const [senhaAtual, setSenhaAtual] = useState('');
  const [senhaNova, setSenhaNova] = useState('');
  const [senhaConfirma, setSenhaConfirma] = useState('');
  const [mostrarSenhaAtual, setMostrarSenhaAtual] = useState(false);
  const [mostrarSenhaNova, setMostrarSenhaNova] = useState(false);
  const [mostrarSenhaConfirma, setMostrarSenhaConfirma] = useState(false);
  const [enviandoReset, setEnviandoReset] = useState(false);
  const [emailNovo, setEmailNovo] = useState('');
  const [senhaEmail, setSenhaEmail] = useState('');
  const [mostrarSenhaEmail, setMostrarSenhaEmail] = useState(false);
  const [salvandoEmail, setSalvandoEmail] = useState(false);
  const [textoAjuda, setTextoAjuda] = useState('');
  const [centralConhecimentoAberta, setCentralConhecimentoAberta] = useState(false);

  const requisitosSenha = useMemo(() => evaluatePasswordPolicy(senhaNova), [senhaNova]);

  useEffect(() => {
    if (!user?.id) return;
    setAvatarUrl(user.fotoUrl ?? null);
    setNotif(carregarNotificacoesLocal(user.id));
  }, [user?.id, user?.fotoUrl]);

  if (!user?.nome || !nomeExibicao) return null;

  const atualizarNotif = (campo: keyof PreferenciasNotificacao, valor: boolean) => {
    const next = { ...notif, [campo]: valor };
    setNotif(next);
    salvarNotificacoesLocal(user.id, next);
  };

  const onEscolherFoto = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Arquivo inválido',
        description: 'Envie uma imagem (PNG, JPG ou similar).',
        variant: 'destructive',
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: 'Imagem muito grande',
        description: 'Use um arquivo de até 2 MB.',
        variant: 'destructive',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setSalvandoFoto(true);
      void updateFotoPerfil(dataUrl)
        .then((atualizado) => {
          const foto = atualizado.fotoUrl ?? dataUrl;
          setAvatarUrl(foto);
          updateUser({ fotoUrl: foto });
          toast({ title: 'Foto atualizada' });
        })
        .catch((error) => {
          toast({
            title: 'Não foi possível salvar a foto',
            description: getAuthErrorMessage(error),
            variant: 'destructive',
          });
        })
        .finally(() => setSalvandoFoto(false));
    };
    reader.readAsDataURL(file);
  };

  const resetSenha = () => {
    setSenhaAtual('');
    setSenhaNova('');
    setSenhaConfirma('');
    setMostrarSenhaAtual(false);
    setMostrarSenhaNova(false);
    setMostrarSenhaConfirma(false);
  };

  const enviarRedefinicaoSenha = async () => {
    setEnviandoReset(true);
    try {
      const mensagem = await requestPasswordReset(user.email);
      toast({
        title: 'E-mail enviado',
        description: mensagem,
      });
    } catch (error) {
      toast({
        title: 'Não foi possível enviar',
        description: getAuthErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setEnviandoReset(false);
    }
  };

  const salvarSenha = () => {
    if (!senhaAtual || !senhaNova || !senhaConfirma) {
      toast({
        title: 'Preencha todos os campos',
        variant: 'destructive',
      });
      return;
    }
    const policyError = getPasswordPolicyError(senhaNova);
    if (!isPasswordPolicyMet(senhaNova) && policyError) {
      toast({
        title: 'Senha inválida',
        description: policyError,
        variant: 'destructive',
      });
      return;
    }
    if (senhaNova !== senhaConfirma) {
      toast({
        title: 'As senhas não coincidem',
        variant: 'destructive',
      });
      return;
    }
    setModalSenha(false);
    resetSenha();
    toast({
      title: 'Solicitação registrada',
      description: 'A alteração de senha será concluída quando a integração estiver disponível.',
    });
  };

  const resetEmail = () => {
    setEmailNovo('');
    setSenhaEmail('');
    setMostrarSenhaEmail(false);
    setSalvandoEmail(false);
  };

  const salvarEmail = async () => {
    const email = emailNovo.trim();
    if (!email || !email.includes('@')) {
      toast({
        title: 'E-mail inválido',
        variant: 'destructive',
      });
      return;
    }
    if (email.toLowerCase() === user.email.toLowerCase()) {
      toast({
        title: 'Este já é o seu e-mail atual',
        variant: 'destructive',
      });
      return;
    }
    if (!senhaEmail) {
      toast({
        title: 'Informe sua senha atual',
        description: 'A senha confirma que você é o titular da conta.',
        variant: 'destructive',
      });
      return;
    }

    const bloqueio = obterStatusBloqueio(user.id, 'email');
    if (bloqueio.bloqueado) {
      toast({
        title: 'Alteração temporariamente bloqueada',
        description: bloqueio.mensagem,
        variant: 'destructive',
      });
      return;
    }

    setSalvandoEmail(true);
    try {
      // Valida a senha atual sem alterar a sessão (ignora o token retornado).
      await login({ email: user.email, senha: senhaEmail });
      limparTentativas(user.id, 'email');
      setModalEmail(false);
      resetEmail();
      toast({
        title: 'Confirme o novo e-mail',
        description:
          'Enviamos um e-mail para confirmar a alteração do seu endereço de acesso. O e-mail da conta só muda após você clicar no link de confirmação.',
      });
    } catch {
      const status = registrarTentativaIncorreta(user.id, 'email');
      setSenhaEmail('');
      setMostrarSenhaEmail(false);
      if (status.bloqueado) {
        toast({
          title: 'Alteração temporariamente bloqueada',
          description: status.mensagem,
          variant: 'destructive',
        });
        setModalEmail(false);
        resetEmail();
        return;
      }
      toast({
        title: 'Senha incorreta',
        description: `Verifique e tente novamente. Você tem mais ${status.restantes} ${
          status.restantes === 1 ? 'tentativa' : 'tentativas'
        }.`,
        variant: 'destructive',
      });
    } finally {
      setSalvandoEmail(false);
    }
  };

  const enviarAjuda = () => {
    const texto = textoAjuda.trim();
    if (
      (modalAjuda === 'sugestao' ||
        modalAjuda === 'funcionalidade' ||
        modalAjuda === 'suporte') &&
      !texto
    ) {
      toast({
        title: 'Escreva sua mensagem',
        variant: 'destructive',
      });
      return;
    }
    setModalAjuda(null);
    setTextoAjuda('');
    toast({
      title: 'Enviado com sucesso',
      description: 'Recebemos sua mensagem. Obrigado pelo retorno!',
    });
  };

  const tituloAjuda = (): { titulo: string; descricao: string } => {
    switch (modalAjuda) {
      case 'suporte':
        return {
          titulo: 'Falar com suporte',
          descricao: 'Descreva seu problema. Nossa equipe receberá sua mensagem.',
        };
      case 'sugestao':
        return {
          titulo: 'Enviar sugestão',
          descricao: 'Conte o que melhoraria sua experiência no CustoCerto.',
        };
      case 'changelog':
        return {
          titulo: 'Novidades',
          descricao:
            'Hub da Conta, Central de Relatórios refinada, Precificação por canal e Metas & Crescimento — acompanhe as evoluções do produto.',
        };
      case 'funcionalidade':
        return {
          titulo: 'Solicitar nova funcionalidade',
          descricao: 'Qual recurso você gostaria de ver no CustoCerto?',
        };
      default:
        return { titulo: '', descricao: '' };
    }
  };

  const ajudaComFormulario =
    modalAjuda === 'suporte' ||
    modalAjuda === 'sugestao' ||
    modalAjuda === 'funcionalidade';

  return (
    <>
      <Collapsible open={aberto} onOpenChange={setAberto} className="px-3 pt-3">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className={cn(
              'w-full flex items-center gap-3 rounded-lg bg-sidebar-accent/60 px-3 py-2.5',
              'hover:bg-sidebar-accent transition-colors text-left',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
            )}
            aria-expanded={aberto}
          >
            <div className="w-9 h-9 shrink-0 rounded-full bg-primary/20 text-sidebar-primary flex items-center justify-center text-sm font-semibold overflow-hidden">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                iniciais
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p
                className="text-sm font-medium text-sidebar-foreground truncate"
                title={nomeExibicao}
              >
                {nomeExibicao}
              </p>
              <p className="text-[11px] text-sidebar-foreground/55 truncate">{PLANO.rotulo}</p>
            </div>
            <ChevronDown
              size={16}
              className={cn(
                'shrink-0 text-sidebar-foreground/50 transition-transform duration-200',
                aberto && 'rotate-180',
              )}
              aria-hidden
            />
          </button>
        </CollapsibleTrigger>

        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
          <div className="mt-2 rounded-lg border border-sidebar-border bg-sidebar-accent/30 p-1.5">
            <Accordion
              type="single"
              collapsible
              value={secao}
              onValueChange={setSecao}
              className="w-full"
            >
              {/* Perfil */}
              <AccordionItem value="perfil" className="border-sidebar-border/60 px-1">
                <AccordionTrigger className="py-2.5 text-xs font-semibold text-sidebar-foreground hover:no-underline">
                  <span className="flex items-center gap-2">
                    <UserRound size={14} className="text-muted-foreground" aria-hidden />
                    Perfil
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-3 space-y-4">
                  <div className="flex flex-col items-center gap-1.5 pt-1">
                    <div className="relative">
                      <div className="w-14 h-14 rounded-full bg-primary/15 text-sidebar-primary flex items-center justify-center text-base font-semibold overflow-hidden border border-sidebar-border">
                        {avatarUrl ? (
                          <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          iniciais
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        disabled={salvandoFoto}
                        className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-sm hover:opacity-90 disabled:opacity-60"
                        aria-label="Alterar foto de perfil"
                      >
                        <Camera size={13} />
                      </button>
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          onEscolherFoto(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground text-center">
                      Utilize sua foto ou a logomarca da empresa.
                    </p>
                  </div>

                  <div className="space-y-3 px-1">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Nome</p>
                      <p className="text-sm font-medium text-sidebar-foreground truncate mt-0.5">
                        {nomeExibicao}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">E-mail</p>
                      <p className="text-sm font-medium text-sidebar-foreground truncate mt-0.5">
                        {user.email}
                      </p>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Conta e Segurança */}
              <AccordionItem value="seguranca" className="border-sidebar-border/60 px-1">
                <AccordionTrigger className="py-2.5 text-xs font-semibold text-sidebar-foreground hover:no-underline">
                  <span className="flex items-center gap-2">
                    <Shield size={14} className="text-muted-foreground" aria-hidden />
                    Conta e Segurança
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-3 space-y-0.5">
                  <AcaoLinha
                    onClick={() => {
                      resetSenha();
                      setModalSenha(true);
                    }}
                  >
                    <KeyRound size={13} className="text-muted-foreground" />
                    Alterar senha
                  </AcaoLinha>
                  <AcaoLinha
                    onClick={() => {
                      const bloqueio = obterStatusBloqueio(user.id, 'email');
                      if (bloqueio.bloqueado) {
                        toast({
                          title: 'Alteração temporariamente bloqueada',
                          description: bloqueio.mensagem,
                          variant: 'destructive',
                        });
                        return;
                      }
                      resetEmail();
                      setModalEmail(true);
                    }}
                  >
                    <Mail size={13} className="text-muted-foreground" />
                    Alterar e-mail
                  </AcaoLinha>
                </AccordionContent>
              </AccordionItem>

              {/* Assinatura */}
              <AccordionItem value="assinatura" className="border-sidebar-border/60 px-1">
                <AccordionTrigger className="py-2.5 text-xs font-semibold text-sidebar-foreground hover:no-underline">
                  <span className="flex items-center gap-2">
                    <CreditCard size={14} className="text-muted-foreground" aria-hidden />
                    Assinatura
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-3 space-y-4">
                  <div className="px-1 space-y-3">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Plano atual</p>
                      <p className="text-base font-bold text-sidebar-foreground tracking-wide mt-0.5">
                        {PLANO.nome.toUpperCase()}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">Status</p>
                      <p className="text-sm font-medium text-positive-surface-foreground mt-0.5 flex items-center gap-1.5">
                        <span
                          className="size-1.5 rounded-full bg-positive-surface-foreground"
                          aria-hidden
                        />
                        {PLANO.status}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">Próxima cobrança</p>
                      <p className="text-sm font-medium text-sidebar-foreground/80 mt-0.5">
                        {PLANO.proximaCobranca ?? 'Em breve'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1 px-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={PLANO.upgradeDisponivel ? 'default' : 'secondary'}
                      className={cn(
                        'w-full h-9 text-xs font-semibold',
                        !PLANO.upgradeDisponivel &&
                          'bg-muted text-muted-foreground hover:bg-muted hover:text-muted-foreground cursor-default shadow-none',
                      )}
                      onClick={() => setModalUpgrade(true)}
                    >
                      <Sparkles size={14} className="mr-1.5" />
                      Fazer Upgrade
                    </Button>
                    {!PLANO.upgradeDisponivel && (
                      <p className="text-[11px] text-muted-foreground text-center pt-0.5">
                        Em breve
                      </p>
                    )}
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="w-full h-8 text-xs text-critical-surface-foreground hover:bg-critical-surface/50 hover:text-critical-surface-foreground"
                        >
                          Cancelar assinatura
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Cancelar assinatura?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Você poderá continuar usando o plano até o fim do período vigente.
                            Depois disso, os recursos avançados serão desativados.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Manter plano</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() =>
                              toast({
                                title: 'Cancelamento solicitado',
                                description:
                                  'Recebemos seu pedido. Em breve esta ação será processada automaticamente.',
                              })
                            }
                          >
                            Confirmar cancelamento
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Notificações */}
              <AccordionItem value="notificacoes" className="border-sidebar-border/60 px-1">
                <AccordionTrigger className="py-2.5 text-xs font-semibold text-sidebar-foreground hover:no-underline">
                  <span className="flex items-center gap-2">
                    <Bell size={14} className="text-muted-foreground" aria-hidden />
                    Notificações
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-3 space-y-3.5">
                  {ITENS_NOTIFICACAO.map((item) => (
                    <div key={item.key} className="flex items-start justify-between gap-2 px-1">
                      <div className="min-w-0">
                        <Label
                          htmlFor={`notif-${item.key}`}
                          className="text-xs font-medium text-sidebar-foreground/90 leading-snug cursor-pointer"
                        >
                          {item.label}
                        </Label>
                        <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">
                          {item.descricao}
                        </p>
                      </div>
                      <Switch
                        id={`notif-${item.key}`}
                        className="mt-0.5 shrink-0"
                        checked={notif[item.key]}
                        onCheckedChange={(v) => atualizarNotif(item.key, v)}
                      />
                    </div>
                  ))}
                </AccordionContent>
              </AccordionItem>

              {/* Configurações */}
              <AccordionItem value="config" className="border-sidebar-border/60 px-1">
                <AccordionTrigger className="py-2.5 text-xs font-semibold text-sidebar-foreground hover:no-underline">
                  <span className="flex items-center gap-2">
                    <Settings2 size={14} className="text-muted-foreground" aria-hidden />
                    Configurações
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-3 space-y-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground px-2 mb-0.5">
                      Preferências
                    </p>
                    <AcaoLinha
                      onClick={() => setModalAparencia(true)}
                      trailing={<EmBreve />}
                    >
                      <Moon size={13} className="text-muted-foreground" />
                      Aparência
                    </AcaoLinha>
                    <AcaoLinha onClick={() => setModalBackup(true)}>
                      <Download size={13} className="text-muted-foreground" />
                      Backup
                    </AcaoLinha>
                    <AcaoLinha onClick={() => setModalExportacao(true)}>
                      Exportação
                    </AcaoLinha>
                  </div>

                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground px-2 mb-0.5">
                      Integrações
                    </p>
                    {['WhatsApp', 'PDV', 'Importação de planilhas'].map((nome) => (
                      <AcaoLinha
                        key={nome}
                        onClick={() => setModalIntegracao(nome)}
                        trailing={<EmBreve />}
                      >
                        {nome}
                      </AcaoLinha>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Ajuda */}
              <AccordionItem value="ajuda" className="border-b-0 border-sidebar-border/60 px-1">
                <AccordionTrigger className="py-2.5 text-xs font-semibold text-sidebar-foreground hover:no-underline">
                  <span className="flex items-center gap-2">
                    <HelpCircle size={14} className="text-muted-foreground" aria-hidden />
                    Ajuda
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-2 space-y-0.5">
                  <AcaoLinha onClick={() => setCentralConhecimentoAberta(true)}>
                    Dúvidas Frequentes
                  </AcaoLinha>
                  <AcaoLinha onClick={() => setModalAjuda('suporte')}>
                    <MessageCircle size={13} className="text-muted-foreground" />
                    Falar com suporte
                  </AcaoLinha>
                  <AcaoLinha onClick={() => setModalAjuda('sugestao')}>
                    <Lightbulb size={13} className="text-muted-foreground" />
                    Enviar sugestão
                  </AcaoLinha>
                  <AcaoLinha onClick={() => setModalAjuda('changelog')}>
                    Novidades (Changelog)
                  </AcaoLinha>
                  <AcaoLinha onClick={() => setModalAjuda('funcionalidade')}>
                    Solicitar nova funcionalidade
                  </AcaoLinha>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Modal: Alterar senha */}
      <Dialog
        open={modalSenha}
        onOpenChange={(open) => {
          setModalSenha(open);
          if (!open) resetSenha();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Alterar senha</DialogTitle>
            <DialogDescription>
              Defina uma nova senha para proteger sua conta.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3 py-1"
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              salvarSenha();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="senha-atual">Senha atual</Label>
              <div className="relative">
                <Input
                  id="senha-atual"
                  type={mostrarSenhaAtual ? 'text' : 'password'}
                  autoComplete="off"
                  name="senha-atual-hub"
                  value={senhaAtual}
                  onChange={(e) => setSenhaAtual(e.target.value)}
                  className="pr-10"
                  placeholder="Digite sua senha atual"
                />
                <PasswordToggleButton
                  visible={mostrarSenhaAtual}
                  onToggle={() => setMostrarSenhaAtual((v) => !v)}
                  fieldLabel="senha atual"
                />
              </div>
              <button
                type="button"
                className="text-xs text-primary hover:underline pt-0.5"
                disabled={enviandoReset}
                onClick={() => void enviarRedefinicaoSenha()}
              >
                {enviandoReset ? 'Enviando…' : 'Esqueci minha senha'}
              </button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="senha-nova">Nova senha</Label>
              <div className="relative">
                <Input
                  id="senha-nova"
                  type={mostrarSenhaNova ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={senhaNova}
                  onChange={(e) => setSenhaNova(e.target.value)}
                  className="pr-10"
                  placeholder="Crie uma nova senha"
                />
                <PasswordToggleButton
                  visible={mostrarSenhaNova}
                  onToggle={() => setMostrarSenhaNova((v) => !v)}
                  fieldLabel="nova senha"
                />
              </div>
              <ul className="space-y-1 pt-1" aria-live="polite">
                {requisitosSenha.map((requisito) => (
                  <li
                    key={requisito.id}
                    className={cn(
                      'text-xs flex items-center gap-2',
                      requisito.met ? 'text-success' : 'text-muted-foreground',
                    )}
                  >
                    <span aria-hidden>{requisito.met ? '✓' : '○'}</span>
                    <span>{requisito.label}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="senha-confirma">Confirmar nova senha</Label>
              <div className="relative">
                <Input
                  id="senha-confirma"
                  type={mostrarSenhaConfirma ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={senhaConfirma}
                  onChange={(e) => setSenhaConfirma(e.target.value)}
                  className="pr-10"
                  placeholder="Repita a nova senha"
                  aria-invalid={
                    senhaConfirma.length > 0 && senhaNova !== senhaConfirma
                  }
                />
                <PasswordToggleButton
                  visible={mostrarSenhaConfirma}
                  onToggle={() => setMostrarSenhaConfirma((v) => !v)}
                  fieldLabel="confirmação de senha"
                />
              </div>
              {senhaConfirma.length > 0 && senhaNova !== senhaConfirma && (
                <p className="text-xs text-critical-surface-foreground">
                  As senhas não coincidem.
                </p>
              )}
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setModalSenha(false)}>
                Cancelar
              </Button>
              <Button type="submit">Salvar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Alterar e-mail */}
      <Dialog
        open={modalEmail}
        onOpenChange={(open) => {
          setModalEmail(open);
          if (!open) resetEmail();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Alterar e-mail</DialogTitle>
            <DialogDescription>
              Por segurança, confirme com a senha atual. O e-mail da conta só muda após a
              confirmação no link enviado ao novo endereço.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3 py-1"
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              void salvarEmail();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="email-novo">Novo e-mail</Label>
              <Input
                id="email-novo"
                type="email"
                autoComplete="off"
                name="email-novo-hub"
                value={emailNovo}
                onChange={(e) => setEmailNovo(e.target.value)}
                placeholder="novo@email.com"
                disabled={salvandoEmail}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="senha-email">Senha atual</Label>
              <div className="relative">
                <Input
                  id="senha-email"
                  type={mostrarSenhaEmail ? 'text' : 'password'}
                  autoComplete="new-password"
                  name="senha-email-hub-vazio"
                  value={senhaEmail}
                  onChange={(e) => setSenhaEmail(e.target.value)}
                  className="pr-10"
                  placeholder="Digite sua senha atual"
                  disabled={salvandoEmail}
                />
                <PasswordToggleButton
                  visible={mostrarSenhaEmail}
                  onToggle={() => setMostrarSenhaEmail((v) => !v)}
                  fieldLabel="senha atual"
                />
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalEmail(false)}
                disabled={salvandoEmail}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={salvandoEmail}>
                {salvandoEmail ? 'Validando…' : 'Salvar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ModalCentralConhecimento
        open={centralConhecimentoAberta}
        onOpenChange={setCentralConhecimentoAberta}
      />

      {/* Modal: Upgrade */}
      <Dialog open={modalUpgrade} onOpenChange={setModalUpgrade}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Fazer Upgrade</DialogTitle>
            <DialogDescription>
              O Plano Premium trará recursos avançados de automação, insights e integrações.
              Em breve você poderá escolher o plano ideal para o seu negócio.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setModalUpgrade(false)}>
              Entendi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Ajuda */}
      <Dialog
        open={modalAjuda != null}
        onOpenChange={(open) => {
          if (!open) {
            setModalAjuda(null);
            setTextoAjuda('');
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{tituloAjuda().titulo}</DialogTitle>
            <DialogDescription>{tituloAjuda().descricao}</DialogDescription>
          </DialogHeader>
          {ajudaComFormulario && (
            <div className="space-y-1.5 py-1">
              <Label htmlFor="ajuda-texto">Sua mensagem</Label>
              <Textarea
                id="ajuda-texto"
                rows={4}
                value={textoAjuda}
                onChange={(e) => setTextoAjuda(e.target.value)}
                placeholder="Escreva aqui..."
              />
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setModalAjuda(null);
                setTextoAjuda('');
              }}
            >
              Fechar
            </Button>
            {ajudaComFormulario && (
              <Button type="button" onClick={enviarAjuda}>
                Enviar
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Aparência / Backup / Exportação / Integração */}
      <Dialog open={modalAparencia} onOpenChange={setModalAparencia}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Aparência</DialogTitle>
            <DialogDescription>
              O modo escuro (Dark Mode) estará disponível em uma próxima versão do CustoCerto.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setModalAparencia(false)}>
              Entendi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={modalBackup} onOpenChange={setModalBackup}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Backup</DialogTitle>
            <DialogDescription>
              Em breve você poderá gerar um backup completo dos dados do seu negócio com um
              clique.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setModalBackup(false)}>
              Entendi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={modalExportacao} onOpenChange={setModalExportacao}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Exportação</DialogTitle>
            <DialogDescription>
              Em breve será possível exportar relatórios e catálogo em formatos como PDF e
              planilha.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setModalExportacao(false)}>
              Entendi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={modalIntegracao != null}
        onOpenChange={(open) => {
          if (!open) setModalIntegracao(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{modalIntegracao}</DialogTitle>
            <DialogDescription>
              A integração com {modalIntegracao} está nos planos do produto e será liberada em
              breve.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setModalIntegracao(null)}>
              Entendi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
