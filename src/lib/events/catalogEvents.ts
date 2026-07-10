import { logApi } from '@/lib/api/config';

/** Disparado após save bem-sucedido da ficha. */
export const FICHA_SAVED_EVENT = 'custocerto:ficha-saved' as const;

/** Disparado após salvar meta/dias de funcionamento na configuração do negócio. */
export const CONFIG_NEGOCIO_SAVED_EVENT = 'custocerto:config-negocio-saved' as const;

export type FichaSavedEventDetail = {
  produtoId?: string;
};

export function dispatchFichaSavedEvent(detail: FichaSavedEventDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<FichaSavedEventDetail>(FICHA_SAVED_EVENT, { detail }));
  logApi(
    'ficha-saved',
    `evento ${FICHA_SAVED_EVENT}${detail.produtoId ? ` produto=${detail.produtoId}` : ''}`
  );
}

export function dispatchConfigNegocioSavedEvent(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CONFIG_NEGOCIO_SAVED_EVENT));
  logApi('config-negocio-saved', `evento ${CONFIG_NEGOCIO_SAVED_EVENT}`);
}
