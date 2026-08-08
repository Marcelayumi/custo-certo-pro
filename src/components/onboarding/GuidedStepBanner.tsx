import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { GuidedCelebration } from '@/lib/onboarding/guidedOnboarding';

type GuidedStepBannerProps = {
  celebration: GuidedCelebration;
  onContinuar: () => void;
};

export function GuidedStepBanner({ celebration, onContinuar }: GuidedStepBannerProps) {
  return (
    <Card className="border-success/25 bg-success/5 shadow-sm animate-fade-in">
      <CardContent className="pt-4 pb-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-success/15 text-success shrink-0">
            <Sparkles size={18} aria-hidden />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-medium text-foreground">{celebration.mensagemSucesso}</p>
            {celebration.mensagemProximo ? (
              <p className="text-sm text-muted-foreground">{celebration.mensagemProximo}</p>
            ) : null}
          </div>
        </div>
        <Button onClick={onContinuar} className="w-full sm:w-auto">
          {celebration.botaoLabel}
          {!celebration.botaoLabel.includes('→') && (
            <ArrowRight size={16} className="ml-2" aria-hidden />
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
