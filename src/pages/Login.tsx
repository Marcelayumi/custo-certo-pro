import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, ChefHat, ArrowRight, LogIn } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { session, loading } = useAuth();

  const redirectTo = useMemo(() => {
    const state = location.state as any;
    return state?.from || '/';
  }, [location.state]);

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && session) navigate(redirectTo, { replace: true });
  }, [loading, session, navigate, redirectTo]);

  const handleEntrar = async () => {
    setSalvando(true);
    setErro(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: senha,
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('email not confirmed')) {
          setErro('A confirmação de e-mail ainda está ativa no provedor de autenticação.');
        } else if (msg.includes('invalid login credentials')) {
          setErro('E-mail ou senha inválidos.');
        } else {
          setErro('Não foi possível entrar agora. Tente novamente em instantes.');
        }
        return;
      }

      toast.success('Login feito com sucesso');
      navigate(redirectTo, { replace: true });
    } catch {
      setErro('Não foi possível entrar. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ChefHat className="text-primary" size={24} />
            <CardTitle>Entrar no CustoCerto</CardTitle>
          </div>
          <CardDescription>
            Use seu e-mail e senha para acessar seus dados.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {erro && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
              {erro}
            </div>
          )}

          <div className="space-y-2">
            <Label>E-mail</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
              <Input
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
            <Label>Senha</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
              <Input
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                className="pl-9 bg-background"
                placeholder="Sua senha"
                type="password"
                autoComplete="current-password"
              />
            </div>
          </div>

          <Button onClick={handleEntrar} disabled={salvando || !email.trim() || !senha}>
            <LogIn size={16} className="mr-2" />
            {salvando ? 'Entrando...' : 'Entrar'}
            <ArrowRight size={16} className="ml-2" />
          </Button>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <Button variant="ghost" className="p-0 h-auto" onClick={() => navigate('/cadastro')}>
              Criar conta
            </Button>
            <Button variant="ghost" className="p-0 h-auto" onClick={() => navigate('/recuperar-senha')}>
              Esqueci a senha
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

