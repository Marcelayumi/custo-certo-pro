import { FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type ExportarRelatorioMenuProps = {
  onExportarPdf: () => void;
  desabilitado?: boolean;
};

export function ExportarRelatorioMenu({ onExportarPdf, desabilitado }: ExportarRelatorioMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={desabilitado}>
          <FileText size={16} className="mr-2" />
          Exportar relatório
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={onExportarPdf}>
          Exportar em PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
