import type { ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

type RelatoriosModuloTabsProps = {
  aba: string;
  onAbaChange: (valor: string) => void;
  conteudoMensal: ReactNode;
  conteudoNegocio: ReactNode;
};

export function RelatoriosModuloTabs({
  aba,
  onAbaChange,
  conteudoMensal,
  conteudoNegocio,
}: RelatoriosModuloTabsProps) {
  return (
    <Tabs value={aba} onValueChange={onAbaChange} className="space-y-6">
      <TabsList
        className={cn(
          'grid w-full grid-cols-1 sm:grid-cols-2 gap-2 h-auto p-1.5',
          'bg-muted/60 rounded-lg',
        )}
      >
        <TabsTrigger
          value="mensal"
          className={cn(
            'py-3.5 px-4 text-sm sm:text-base font-medium rounded-lg transition-all duration-200',
            'data-[state=active]:bg-background data-[state=active]:shadow-md',
            'data-[state=active]:text-foreground data-[state=inactive]:text-muted-foreground',
          )}
        >
          📅 Relatório Mensal
        </TabsTrigger>
        <TabsTrigger
          value="negocio"
          className={cn(
            'py-3.5 px-4 text-sm sm:text-base font-medium rounded-lg transition-all duration-200',
            'data-[state=active]:bg-background data-[state=active]:shadow-md',
            'data-[state=active]:text-foreground data-[state=inactive]:text-muted-foreground',
          )}
        >
          📦 Análise do Negócio
        </TabsTrigger>
      </TabsList>

      <TabsContent value="mensal" className="mt-0 space-y-6 focus-visible:outline-none">
        {conteudoMensal}
      </TabsContent>

      <TabsContent value="negocio" className="mt-0 focus-visible:outline-none">
        {conteudoNegocio}
      </TabsContent>
    </Tabs>
  );
}
