import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChefHat, Lock, KeyRound, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { resetPassword, getAuthErrorMessage } from '@/services/api/authService';
import { toast } from 'sonner';

export default function ResetarSenha() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = useMemo(() => searchParams.get('token')?.trim() ?? '', [searchParams]);

  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const handleSalvar = async (e?: FormEvent) => {
    e?.preventDefault();
    setErro(null);

    if (!token) {
      setErro('Link inválido. Solicite um novo em "Esqueci minha senha".');
      return;
    }

    if (senha.length < 6) {
      setErro('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (senha !== confirmarSenha) {
      setErro('As senhas não coincidem.');
      return;
    }

    setSalvando(true);
    try {
      await resetPassword({ token, senha });
      toast.success('Senha alterada com sucesso.');
      navigate('/login', { replace: true });
    } catch (error) {
      setErro(getAuthErrorMessage(error));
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
            <CardTitle className="text-xl">Nova senha</CardTitle>
          </div>
          <CardDescription>Defina uma nova senha para sua conta.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!token && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
              Link inválido ou incompleto. Solicite um novo em &quot;Esqueci minha senha&quot;.
            </div>
          )}

          {erro && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
              {erro}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSalvar}>
            <div className="space-y-2">
              <Label>Nova senha</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <Input
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="pl-9 bg-background"
                  placeholder="Mínimo 6 caracteres"
                  type="password"
                  autoComplete="new-password"
                  disabled={!token}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Confirmar senha</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <Input
                  value={confirmarSenha}
                  onChange={(e) => setConfirmarSenha(e.target.value)}
                  className="pl-9 bg-background"
                  placeholder="Repita a senha"
                  type="password"
                  autoComplete="new-password"
                  disabled={!token}
                />
              </div>
            </div>

            <Button type="submit" disabled={salvando || !token || !senha || !confirmarSenha}>
              <KeyRound size={16} className="mr-2" />
              {salvando ? 'Salvando...' : 'Salvar nova senha'}
              <ArrowRight size={16} className="ml-2" />
            </Button>
          </form>

          <Button variant="ghost" className="w-full" onClick={() => navigate('/login')}>
            Voltar para login
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
