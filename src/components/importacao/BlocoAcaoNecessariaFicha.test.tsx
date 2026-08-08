import { describe, expect, it } from 'vitest';
import {
  destacarNomeNoResumo,
  dividirImpactoParaDestaque,
} from '@/components/importacao/BlocoAcaoNecessariaFicha';

describe('dividirImpactoParaDestaque', () => {
  it('separa continuidade e consequência do texto aprovado', () => {
    const partes = dividirImpactoParaDestaque(
      'A importação poderá continuar normalmente, porém o custo deste item permanecerá pendente até que essa informação seja revisada.',
    );
    expect(partes).toEqual({
      continuidade: 'A importação poderá continuar normalmente.',
      consequencia:
        'O custo deste item permanecerá pendente até que essa informação seja revisada.',
    });
  });

  it('retorna null quando não há separador', () => {
    expect(dividirImpactoParaDestaque('Texto único sem divisão.')).toBeNull();
  });
});

describe('destacarNomeNoResumo', () => {
  it('mantém o texto e isola o nome entre aspas', () => {
    const node = destacarNomeNoResumo(
      'Verifique a unidade utilizada pela embalagem "Fita de Cetim".',
    );
    expect(node).not.toBe(
      'Verifique a unidade utilizada pela embalagem "Fita de Cetim".',
    );
    // Fragmento com strong no meio
    expect(JSON.stringify(node)).toMatch(/Fita de Cetim/);
  });
});
