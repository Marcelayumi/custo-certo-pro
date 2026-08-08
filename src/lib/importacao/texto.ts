/** Utilitários de texto para importação (acentos, normalização). */

export function normalizarTexto(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizarCabecalho(valor: string): string {
  return normalizarTexto(valor)
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Converte "24,90" / "R$ 1.234,56" / "24.90" em número. */
export function parseNumeroBr(valor: string): number | null {
  if (valor == null) return null;
  let texto = String(valor).trim();
  if (!texto) return null;

  texto = texto
    .replace(/r\$\s*/gi, '')
    .replace(/\s/g, '')
    .replace(/[^\d,.-]/g, '');

  if (!texto || texto === '-' || texto === '.' || texto === ',') return null;

  // Formato BR: 1.234,56
  if (texto.includes(',') && texto.includes('.')) {
    texto = texto.replace(/\./g, '').replace(',', '.');
  } else if (texto.includes(',')) {
    texto = texto.replace(',', '.');
  }

  const n = Number(texto);
  return Number.isFinite(n) ? n : null;
}

export function linhaTotalmenteVazia(valores: Record<string, string>): boolean {
  return Object.values(valores).every((v) => !String(v ?? '').trim());
}
