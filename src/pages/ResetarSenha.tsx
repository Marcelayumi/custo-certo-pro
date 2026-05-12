import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChefHat, Lock, RefreshCcw, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export default function ResetarSenha() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();

  const [novaSenha, setNovaSenha] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    setErro(null);
  }, [session]);

  const handleSalvarSenha = async () => {
    setSalvando(true);
    setErro(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: novaSenha });
      if (error) {
        setErro('Não foi possível redefinir a senha. Tente novamente.');
        return;
      }
      toast.success('Senha atualizada');
      navigate('/login', { replace: true });
    } catch {
      setErro('Não foi possível redefinir a senha. Tente novamente.');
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
            <CardTitle>Nova senha</CardTitle>
          </div>
          <CardDescription>Use o link de redefinição para criar uma nova senha.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading && <p className="text-sm text-muted-foreground">Verificando o link...</p>}

          {!loading && !session && (
            <div className="p-3 rounded-lg bg-muted/40 border border-border text-sm text-muted-foreground">
              Não encontramos uma sessão válida para redefinir a senha. Use o link enviado no seu e-mail.
            </div>
          )}

          {!loading && session && (
            <>
              {erro && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                  {erro}
                </div>
              )}

              <div className="space-y-2">
                <Label>Nova senha</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                  <Input
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    className="pl-9 bg-background"
                    placeholder="Crie uma nova senha"
                    type="password"
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <Button onClick={handleSalvarSenha} disabled={salvando || novaSenha.length < 6}>
                <RefreshCcw size={16} className="mr-2" />
                {salvando ? 'Salvando...' : 'Salvar senha'}
                <ArrowRight size={16} className="ml-2" />
              </Button>
            </>
          )}

          <Button variant="ghost" className="w-full" onClick={() => navigate('/login')}>
            Voltar para login
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

