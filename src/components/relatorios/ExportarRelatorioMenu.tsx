import { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type ExportarRelatorioMenuProps = {
  onExportarPdf: () => void;
  onExportarExcel?: () => void;
  onImprimir?: () => void;
  desabilitado?: boolean;
};

/**
 * Ação complementar da Central de Relatórios.
 * PDF disponível agora; Excel e Imprimir ficam estruturados para evolução.
 */
export function ExportarRelatorioMenu({
  onExportarPdf,
  onExportarExcel,
  onImprimir,
  desabilitado,
}: ExportarRelatorioMenuProps) {
  const [carregandoPdf, setCarregandoPdf] = useState(false);

  const handleExportarPdf = () => {
    setCarregandoPdf(true);
    try {
      onExportarPdf();
      toast.success('PDF gerado com sucesso.');
    } catch (error) {
      console.error(error);
      toast.error('Não foi possível gerar o PDF. Tente novamente.');
    } finally {
      setCarregandoPdf(false);
    }
  };

  const handleExcel = () => {
    if (onExportarExcel) {
      onExportarExcel();
      return;
    }
    toast.message('Exportar Excel estará disponível em breve.');
  };

  const handleImprimir = () => {
    if (onImprimir) {
      onImprimir();
      return;
    }
    toast.message('Impressão estará disponível em breve.');
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={desabilitado || carregandoPdf}>
          {carregandoPdf ? (
            <Loader2 size={16} className="mr-2 animate-spin" />
          ) : (
            <Download size={16} className="mr-2" />
          )}
          Exportar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={handleExportarPdf} disabled={carregandoPdf}>
          <FileText size={14} className="mr-2" />
          Exportar PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExcel}>
          <FileSpreadsheet size={14} className="mr-2" />
          Exportar Excel
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleImprimir}>
          <Printer size={14} className="mr-2" />
          Imprimir
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
