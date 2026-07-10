import { Sparkles, ArrowRight, ChefHat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PrimeirosPassosChecklist } from '@/components/dashboard/PrimeirosPassosChecklist';
import type { PassoOnboarding } from '@/lib/dashboard/onboardingDashboard';

type DashboardBoasVindasProps = {
  passos: PassoOnboarding[];
  onCadastrarIngredientes: () => void;
};

export function DashboardBoasVindas({ passos, onCadastrarIngredientes }: DashboardBoasVindasProps) {
  return (
    <div className="max-w-2xl space-y-5 animate-fade-in">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <ChefHat size={22} />
          <h2 className="text-2xl font-bold text-foreground">Bem-vindo ao CustoCerto!</h2>
        </div>
        <p className="text-lg text-muted-foreground">Vamos montar sua operação.</p>
      </div>

      <Card className="border-primary/15 bg-primary/5 shadow-sm">
        <CardContent className="pt-5 pb-5 space-y-3">
          <p className="text-sm text-foreground/90 leading-relaxed">
            O primeiro passo é cadastrar seus ingredientes e embalagens.
            Depois você poderá criar produtos, montar fichas técnicas, descobrir o preço ideal de venda
            e acompanhar os resultados do seu negócio.
          </p>
        </CardContent>
      </Card>

      <Button size="lg" onClick={onCadastrarIngredientes} className="w-full sm:w-auto">
        <Sparkles size={16} className="mr-2" />
        Cadastrar ingredientes e embalagens
        <ArrowRight size={16} className="ml-2" />
      </Button>

      <PrimeirosPassosChecklist passos={passos} />
    </div>
  );
}
