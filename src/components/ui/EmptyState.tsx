import { LucideIcon } from 'lucide-react';
import { Button } from './button';

interface EmptyStateProps {
  icon: LucideIcon;
  titulo: string;
  descricao: string;
  acao?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({ icon: Icon, titulo, descricao, acao }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center animate-fade-in">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
        <Icon className="text-muted-foreground" size={28} />
      </div>
      <h3 className="font-display font-semibold text-foreground mb-2">{titulo}</h3>
      <p className="text-sm text-muted-foreground max-w-sm mb-6">{descricao}</p>
      {acao && (
        <Button onClick={acao.onClick}>
          {acao.label}
        </Button>
      )}
    </div>
  );
}
