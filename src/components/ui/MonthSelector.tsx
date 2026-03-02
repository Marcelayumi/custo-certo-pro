import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format, addMonths, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface MonthSelectorProps {
  mesReferencia: Date;
  onChange: (data: Date) => void;
}

export function MonthSelector({ mesReferencia, onChange }: MonthSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => onChange(subMonths(mesReferencia, 1))}>
        <ChevronLeft size={16} />
      </Button>
      <span className="text-sm font-medium capitalize min-w-[140px] text-center">
        {format(mesReferencia, 'MMMM yyyy', { locale: ptBR })}
      </span>
      <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => onChange(addMonths(mesReferencia, 1))}>
        <ChevronRight size={16} />
      </Button>
    </div>
  );
}
