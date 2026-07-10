import { useState } from 'react';
import { AnaliseNegocio } from '@/components/relatorios/AnaliseNegocio';
import { RelatorioMensalConteudo } from '@/components/relatorios/RelatorioMensalConteudo';
import { RelatoriosModuloTabs } from '@/components/relatorios/RelatoriosModuloTabs';

export default function Relatorios() {
  const [aba, setAba] = useState('mensal');

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="page-header">Central de Relatórios</h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          Acompanhe o desempenho financeiro e entenda a situação atual dos seus produtos.
        </p>
      </div>

      <RelatoriosModuloTabs
        aba={aba}
        onAbaChange={setAba}
        conteudoMensal={<RelatorioMensalConteudo />}
        conteudoNegocio={<AnaliseNegocio />}
      />
    </div>
  );
}
