import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, ChefHat, UserPlus, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export default function Cadastro() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && session) navigate('/', { replace: true });
  }, [loading, session, navigate]);

  const handleCadastrar = async () => {
    setSalvando(true);
    setErro(null);
    setMensagem(null);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password: senha,
      });

      if (error) {
        setErro('Não foi possível criar sua conta. Verifique seus dados e tente novamente.');
        return;
      }

      const jaExiste = (data.user?.identities?.length ?? 0) === 0;
      if (jaExiste) {
        const { error: signInExistingError } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password: senha,
        });

        if (!signInExistingError) {
          toast.success('Este e-mail já estava cadastrado. Login realizado com sucesso.');
          navigate('/', { replace: true });
          return;
        }

        setErro('Este e-mail já está cadastrado. Use a senha correta ou recupere sua senha.');
        return;
      }

      if (data.session) {
        toast.success('Cadastro concluído. Você já está conectado.');
        navigate('/', { replace: true });
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: senha,
      });

      if (signInError) {
        if (signInError.message.toLowerCase().includes('email not confirmed')) {
          setErro('A confirmação de e-mail ainda está ativa no provedor de autenticação.');
          return;
        }

        setErro('Conta criada, mas não foi possível entrar automaticamente. Tente fazer login.');
        navigate('/login', { replace: true });
        return;
      }

      toast.success('Cadastro concluído. Você já está conectado.');
      navigate('/', { replace: true });
    } catch {
      setErro('Não foi possível concluir o cadastro agora. Tente novamente.');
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
            <CardTitle>Criar conta</CardTitle>
          </div>
          <CardDescription>Cadastre e gerencie seus dados com segurança.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {erro && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
              {erro}
            </div>
          )}
          {mensagem && (
            <div className="p-3 rounded-lg bg-muted/40 border border-border text-sm text-muted-foreground">
              {mensagem}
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
                placeholder="Crie uma senha"
                type="password"
                autoComplete="new-password"
              />
            </div>
          </div>

          <Button onClick={handleCadastrar} disabled={salvando || !email.trim() || senha.length < 6}>
            <UserPlus size={16} className="mr-2" />
            {salvando ? 'Criando...' : 'Criar conta'}
            <ArrowRight size={16} className="ml-2" />
          </Button>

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

