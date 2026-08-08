/**
 * Registry do motor único.
 * Para adicionar um novo tipo no futuro: crie o adapter e registre aqui.
 */

import type { AdapterImportacao, TipoImportacaoId } from '@/lib/importacao/motor/tiposMotor';
import { adapterImportacaoInsumos } from '@/lib/importacao/motor/adapters/insumos';
import { adapterImportacaoProdutos } from '@/lib/importacao/motor/adapters/produtos';
import { adapterImportacaoFichas } from '@/lib/importacao/motor/adapters/fichas';

const adapters: AdapterImportacao[] = [
  adapterImportacaoInsumos,
  adapterImportacaoProdutos,
  adapterImportacaoFichas,
];

export function listarAdaptersImportacao(): AdapterImportacao[] {
  return [...adapters];
}

export function obterAdapterImportacao(id: TipoImportacaoId): AdapterImportacao | undefined {
  return adapters.find((a) => a.id === id);
}

/** Permite testes ou extensões registrarem adapters adicionais. */
export function registrarAdapterImportacao(adapter: AdapterImportacao): void {
  const idx = adapters.findIndex((a) => a.id === adapter.id);
  if (idx >= 0) adapters[idx] = adapter;
  else adapters.push(adapter);
}
