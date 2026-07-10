import { useEffect, useState, type FormEvent } from 'react';

import { useNavigate } from 'react-router-dom';

import { Mail, Lock, ChefHat, UserPlus, ArrowRight, User } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

import { Button } from '@/components/ui/button';

import { Input } from '@/components/ui/input';

import { Label } from '@/components/ui/label';

import { useAuth } from '@/auth/AuthProvider';

import { register, getAuthErrorMessage } from '@/services/api/authService';

import { toast } from 'sonner';



export default function Cadastro() {

  const navigate = useNavigate();

  const { isAuthenticated, loading, completeAuth } = useAuth();



  const [nome, setNome] = useState('');

  const [email, setEmail] = useState('');

  const [senha, setSenha] = useState('');

  const [confirmarSenha, setConfirmarSenha] = useState('');

  const [salvando, setSalvando] = useState(false);

  const [erro, setErro] = useState<string | null>(null);



  useEffect(() => {

    if (!loading && isAuthenticated) navigate('/', { replace: true });

  }, [loading, isAuthenticated, navigate]);



  const handleCadastrar = async (e?: FormEvent) => {

    e?.preventDefault();

    setSalvando(true);

    setErro(null);



    if (senha.length < 6) {

      setErro('A senha deve ter pelo menos 6 caracteres.');

      setSalvando(false);

      return;

    }



    if (senha !== confirmarSenha) {

      setErro('As senhas não coincidem.');

      setSalvando(false);

      return;

    }



    if (!nome.trim()) {

      setErro('Informe seu nome.');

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

          <form className="space-y-4" onSubmit={handleCadastrar}>

          {erro && (

            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">

              {erro}

            </div>

          )}



          <div className="space-y-2">

            <Label>Nome</Label>

            <div className="relative">

              <User className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />

              <Input

                value={nome}

                onChange={(e) => setNome(e.target.value)}

                className="pl-9 bg-background"

                placeholder="Seu nome"

                autoComplete="name"

              />

            </div>

          </div>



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

              />

            </div>

          </div>



          <Button

            type="submit"

            disabled={salvando || !nome.trim() || !email.trim() || senha.length < 6 || !confirmarSenha}

          >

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


