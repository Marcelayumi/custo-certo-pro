/**
 * Monta o view-model do checklist a partir da sessão (já revalidada).
 */

import type {
  ChecklistSessaoViewModel,
  ItemChecklistGrupo,
  ModuloOrigemSessaoImportacao,
  SessaoImportacao,
} from '@/lib/importacao/sessao/tiposSessaoImportacao';

const ORDEM_MODULOS: ModuloOrigemSessaoImportacao[] = [
  'ingredientes',
  'embalagens',
  'produtos',
  'fichas',
  'classificacao',
  'precificacao',
];

const ROTULO_MODULO: Record<ModuloOrigemSessaoImportacao, string> = {
  ingredientes: 'Ingredientes',
  embalagens: 'Embalagens',
  produtos: 'Produtos',
  fichas: 'Fichas Técnicas',
  classificacao: 'Classificação Inteligente',
  precificacao: 'Precificação',
};

export function montarChecklistSessaoImportacao(
  sessao: SessaoImportacao,
): ChecklistSessaoViewModel {
  const total = Math.max(sessao.totalPendenciasInicial, 1);
  const restantes = sessao.pendencias.length;
  const resolvidas = Math.max(0, sessao.totalPendenciasInicial - restantes);

  const grupos: ItemChecklistGrupo[] = [];

  // Marcos concluídos (ou classificação ainda pendente como marco)
  for (const marco of sessao.marcos) {
    if (marco.id === 'classificacao-inteligente') {
      const pendClassif = sessao.pendencias.filter((p) => p.modulo === 'classificacao');
      grupos.push({
        id: marco.id,
        rotulo: marco.rotulo,
        status: marco.concluido && pendClassif.length === 0 ? 'concluido' : 'pendente',
        modulo: 'classificacao',
        pendenciasRestantes: pendClassif.length,
        itens: pendClassif.map((p) => ({
          id: p.id,
          texto: p.titulo,
          justificativa: p.justificativa,
          ctaRotulo: p.ctaRotulo,
          ctaRota: p.ctaRota,
        })),
      });
      continue;
    }
    grupos.push({
      id: marco.id,
      rotulo: marco.rotulo,
      status: marco.concluido ? 'concluido' : 'pendente',
      modulo: marco.modulo,
      pendenciasRestantes: 0,
      itens: [],
    });
  }

  // Agrupa pendências restantes por módulo (exceto classificação já no marco)
  const porModulo = new Map<ModuloOrigemSessaoImportacao, typeof sessao.pendencias>();
  for (const p of sessao.pendencias) {
    if (p.modulo === 'classificacao') continue;
    const lista = porModulo.get(p.modulo) ?? [];
    lista.push(p);
    porModulo.set(p.modulo, lista);
  }

  for (const modulo of ORDEM_MODULOS) {
    if (modulo === 'classificacao') continue;
    const itens = porModulo.get(modulo);
    if (!itens || itens.length === 0) continue;

    // Evita duplicar se já existe marco do mesmo módulo sem pendências — aqui há pendências
    const jaTemGrupoPendente = grupos.some(
      (g) => g.modulo === modulo && g.status === 'pendente' && g.itens.length > 0,
    );
    if (jaTemGrupoPendente) continue;

    grupos.push({
      id: `modulo-${modulo}`,
      rotulo: ROTULO_MODULO[modulo],
      status: 'pendente',
      modulo,
      pendenciasRestantes: itens.length,
      itens: itens.map((p) => ({
        id: p.id,
        texto: p.titulo,
        justificativa: p.justificativa,
        ctaRotulo: p.ctaRotulo,
        ctaRota: p.ctaRota,
      })),
    });
  }

  // Ordena: pendentes primeiro (o que falta), concluídos depois
  grupos.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'pendente' ? -1 : 1;
    const ia = ORDEM_MODULOS.indexOf(a.modulo ?? 'produtos');
    const ib = ORDEM_MODULOS.indexOf(b.modulo ?? 'produtos');
    return ia - ib;
  });

  const todasResolvidas = restantes === 0 && sessao.marcos.every((m) => m.concluido);

  let mensagemProgresso: string;
  if (todasResolvidas) {
    mensagemProgresso = 'Todas as pendências da importação foram resolvidas.';
  } else if (restantes === 1) {
    mensagemProgresso = 'Ainda falta 1 ação para concluir sua importação.';
  } else {
    mensagemProgresso = `Ainda faltam ${restantes} ações para concluir sua importação.`;
  }

  return {
    progresso: { resolvidas, total: sessao.totalPendenciasInicial, restantes },
    mensagemProgresso,
    grupos,
    todasResolvidas,
  };
}
