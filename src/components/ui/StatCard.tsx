import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  titulo: string;
  valor: string;
  icon: LucideIcon;
  descricao?: string;
  variante?: 'default' | 'success' | 'warning' | 'destructive';
}

export function StatCard({ titulo, valor, icon: Icon, descricao, variante = 'default' }: StatCardProps) {
  const iconColors = {
    default: 'bg-primary/10 text-primary',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    destructive: 'bg-destructive/10 text-destructive',
  };

  return (
    <div className="stat-card animate-fade-in">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="stat-label">{titulo}</p>
          <p className={cn(
            "stat-value",
            variante === 'success' && "text-success",
            variante === 'destructive' && "text-destructive",
            variante === 'warning' && "text-warning"
          )}>
            {valor}
          </p>
          {descricao && (
            <p className="text-xs text-muted-foreground">{descricao}</p>
          )}
        </div>
        <div className={cn("p-3 rounded-xl", iconColors[variante])}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}
