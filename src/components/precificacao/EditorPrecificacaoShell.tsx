import type { ComponentType, ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

type EditorPrecificacaoShellProps = {
  modo: 'dialog' | 'sheet';
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  titulo: string;
  descricao: string;
  children: ReactNode;
};

type CabecalhoFichaPrecificacaoProps = {
  titulo: string;
  descricao: string;
  Title: ComponentType<{ className?: string; children: ReactNode }>;
  Description: ComponentType<{ className?: string; children: ReactNode }>;
};

function CabecalhoFichaPrecificacao({
  titulo,
  descricao,
  Title,
  Description,
}: CabecalhoFichaPrecificacaoProps) {
  return (
    <>
      <p className="text-[13px] font-medium leading-snug text-muted-foreground">
        📋 Ficha de Precificação
      </p>
      <Title className="mt-1.5 text-xl font-semibold leading-tight tracking-tight text-primary">
        {titulo}
      </Title>
      {descricao ? (
        <Description className="mt-1 text-xs leading-snug text-muted-foreground">
          {descricao}
        </Description>
      ) : null}
    </>
  );
}

export function EditorPrecificacaoShell({
  modo,
  aberto,
  onAbertoChange,
  titulo,
  descricao,
  children,
}: EditorPrecificacaoShellProps) {
  if (modo === 'dialog') {
    return (
      <Dialog open={aberto} onOpenChange={onAbertoChange}>
        <DialogContent className="max-w-[min(85vw,56rem)] w-[92vw] sm:w-full max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <div className="shrink-0 border-b px-6 pt-5 pb-6 pr-12">
            <DialogHeader className="space-y-0 text-left">
              <CabecalhoFichaPrecificacao
                titulo={titulo}
                descricao={descricao}
                Title={DialogTitle}
                Description={DialogDescription}
              />
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-6">
            <div className="space-y-6 pb-10">{children}</div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={aberto} onOpenChange={onAbertoChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl lg:max-w-3xl">
        <SheetHeader className="space-y-0 text-left pr-8">
          <CabecalhoFichaPrecificacao
            titulo={titulo}
            descricao={descricao}
            Title={SheetTitle}
            Description={SheetDescription}
          />
        </SheetHeader>
        <div className="space-y-6 pb-10 mt-6">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
