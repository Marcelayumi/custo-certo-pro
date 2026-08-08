import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, ChefHat, UserPlus, ArrowRight, User, Eye, EyeOff } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/auth/AuthProvider';
import { register, getAuthErrorMessage } from '@/services/api/authService';
import {
  evaluatePasswordPolicy,
  getPasswordPolicyError,
  isPasswordPolicyMet,
  passwordsMatch,
} from '@/lib/auth/passwordPolicy';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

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

export default function Cadastro() {
  const navigate = useNavigate();
  const { isAuthenticated, loading, completeAuth } = useAuth();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  const [tentouEnviar, setTentouEnviar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const requisitosSenha = useMemo(() => evaluatePasswordPolicy(senha), [senha]);
  const senhaValida = isPasswordPolicyMet(senha);
  const senhasCoincidem = passwordsMatch(senha, confirmarSenha);
  const confirmacaoPreenchida = confirmarSenha.length > 0;
  const divergenciaConfirmacao = confirmacaoPreenchida && !senhasCoincidem;

  useEffect(() => {
    if (!loading && isAuthenticated) navigate('/', { replace: true });
  }, [loading, isAuthenticated, navigate]);

  const handleCadastrar = async (e?: FormEvent) => {
    e?.preventDefault();
    setTentouEnviar(true);
    setSalvando(true);
    setErro(null);

    if (!nome.trim()) {
      setErro('Informe seu nome.');
      setSalvando(false);
      return;
    }

    const erroSenha = getPasswordPolicyError(senha);
    if (erroSenha) {
      setErro(erroSenha);
      setSalvando(false);
      return;
    }

    if (!confirmarSenha) {
      setErro('Confirme sua senha.');
      setSalvando(false);
      return;
    }

    if (!senhasCoincidem) {
      setErro('As senhas não coincidem.');
      setSalvando(false);
      return;
    }

    try {
      const response = await register({ email, senha, nome });
      completeAuth(response);
      toast.success('Cadastro concluído. Você já está conectado.');
      navigate('/', { replace: true });
    } catch (error) {
      setErro(getAuthErrorMessage(error));
    } finally {
      setSalvando(false);
    }
  };

  const podeEnviar =
    nome.trim().length > 0 &&
    email.trim().length > 0 &&
    senhaValida &&
    confirmarSenha.length > 0 &&
    senhasCoincidem &&
    !salvando;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ChefHat className="text-primary" size={24} />
            <CardTitle className="text-xl">Criar conta</CardTitle>
          </div>
          <CardDescription>Cadastre e gerencie seus dados com segurança.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="space-y-4" onSubmit={handleCadastrar}>
            {erro && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                {erro}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="cadastro-nome">Nome</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <Input
                  id="cadastro-nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="pl-9 bg-background"
                  placeholder="Seu nome"
                  autoComplete="name"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cadastro-email">E-mail</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <Input
                  id="cadastro-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9 bg-background"
                  placeholder="seuemail@exemplo.com"
                  type="email"
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cadastro-senha">Senha</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <Input
                  id="cadastro-senha"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="pl-9 pr-10 bg-background"
                  placeholder="Crie uma senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  autoComplete="new-password"
                />
                <PasswordToggleButton
                  visible={mostrarSenha}
                  onToggle={() => setMostrarSenha((v) => !v)}
                  fieldLabel="senha"
                />
              </div>
              <ul className="space-y-1 pt-1" aria-live="polite">
                {requisitosSenha.map((requisito) => (
                  <li
                    key={requisito.id}
                    className={cn(
                      'text-xs flex items-center gap-2',
                      requisito.met
                        ? 'text-success'
                        : tentouEnviar
                          ? 'text-critical-surface-foreground'
                          : 'text-muted-foreground',
                    )}
                  >
                    <span aria-hidden>{requisito.met ? '✓' : '○'}</span>
                    <span>{requisito.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cadastro-confirmar-senha">Confirmar senha</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <Input
                  id="cadastro-confirmar-senha"
                  value={confirmarSenha}
                  onChange={(e) => setConfirmarSenha(e.target.value)}
                  className="pl-9 pr-10 bg-background"
                  placeholder="Repita a senha"
                  type={mostrarConfirmarSenha ? 'text' : 'password'}
                  autoComplete="new-password"
                  aria-invalid={divergenciaConfirmacao || (tentouEnviar && !confirmarSenha)}
                />
                <PasswordToggleButton
                  visible={mostrarConfirmarSenha}
                  onToggle={() => setMostrarConfirmarSenha((v) => !v)}
                  fieldLabel="confirmação de senha"
                />
              </div>
              {divergenciaConfirmacao && (
                <p className="text-xs text-critical-surface-foreground">As senhas não coincidem.</p>
              )}
            </div>

            <Button type="submit" disabled={!podeEnviar}>
              <UserPlus size={16} className="mr-2" />
              {salvando ? 'Criando...' : 'Criar conta'}
              <ArrowRight size={16} className="ml-2" />
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <Button variant="ghost" className="p-0 h-auto" onClick={() => navigate('/login')}>
              Voltar para login
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
