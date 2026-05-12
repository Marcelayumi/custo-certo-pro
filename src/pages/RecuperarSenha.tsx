import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, ChefHat, KeyRound, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const appBaseUrl = (import.meta.env.VITE_APP_BASE_URL as string | undefined)?.trim() || window.location.origin;

export default function RecuperarSenha() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const handleEnviar = async () => {
    setEnviando(true);
    setErro(null);
    setOk(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        {
          // O Supabase vai redirecionar de volta para nossa página com um token.
          redirectTo: `${appBaseUrl}/resetar-senha`,
        }
      );

      if (error) {
        setErro('Não foi possível enviar o link agora. Tente novamente.');
        return;
      }

      const msg = 'Se o e-mail existir, enviaremos um link para redefinir sua senha.';
      setOk(msg);
      toast.success('Link enviado');
    } catch {
      setErro('Não foi possível enviar o link agora. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ChefHat className="text-primary" size={24} />
            <CardTitle>Recuperar senha</CardTitle>
          </div>
          <CardDescription>Informe seu e-mail e enviaremos um link de redefinição.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {erro && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
              {erro}
            </div>
          )}
          {ok && (
            <div className="p-3 rounded-lg bg-muted/40 border border-border text-sm text-muted-foreground">
              {ok}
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

          <Button onClick={handleEnviar} disabled={enviando || !email.trim()}>
            <KeyRound size={16} className="mr-2" />
            {enviando ? 'Enviando...' : 'Enviar link'}
            <ArrowRight size={16} className="ml-2" />
          </Button>

          <Button variant="ghost" className="w-full" onClick={() => navigate('/login')}>
            Voltar
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

