import { useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

type BotaoExportarPdfProps = {
  onExportar: () => void;
  desabilitado?: boolean;
};

export function BotaoExportarPdf({ onExportar, desabilitado }: BotaoExportarPdfProps) {
  const [carregando, setCarregando] = useState(false);

  const handleClick = () => {
    setCarregando(true);
    try {
      onExportar();
      toast.success('PDF gerado com sucesso.');
    } catch (error) {
      console.error(error);
      toast.error('Não foi possível gerar o PDF. Tente novamente.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleClick}
      disabled={desabilitado || carregando}
    >
      {carregando ? (
        <Loader2 size={16} className="mr-2 animate-spin" />
      ) : (
        <FileText size={16} className="mr-2" />
      )}
      Exportar PDF
    </Button>
  );
}
