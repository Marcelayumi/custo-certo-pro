import { useState } from 'react';
import { AnaliseNegocio } from '@/components/relatorios/AnaliseNegocio';
import { RelatorioMensalConteudo } from '@/components/relatorios/RelatorioMensalConteudo';
import { RelatoriosModuloTabs } from '@/components/relatorios/RelatoriosModuloTabs';
import { PageHeader } from '@/components/ui/PageHeader';

export default function Relatorios() {
  const [aba, setAba] = useState('mensal');

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        titulo="Central de Relatórios"
        descricao="Acompanhe o desempenho financeiro e entenda a situação atual dos seus produtos."
      />

      <RelatoriosModuloTabs
        aba={aba}
        onAbaChange={setAba}
        conteudoMensal={<RelatorioMensalConteudo />}
        conteudoNegocio={<AnaliseNegocio />}
      />
    </div>
  );
}
