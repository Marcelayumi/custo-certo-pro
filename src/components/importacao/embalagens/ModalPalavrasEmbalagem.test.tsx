import { describe, expect, it } from 'vitest';
import { PALAVRAS_EMBALAGEM_SUGERIDAS } from '@/lib/importacao/embalagens/preferenciaPalavrasEmbalagem';
import { render, screen, fireEvent } from '@testing-library/react';
import { ModalPalavrasEmbalagem } from '@/components/importacao/embalagens/ModalPalavrasEmbalagem';

describe('ModalPalavrasEmbalagem', () => {
  it('abre com todas as palavras sugeridas pré-selecionadas', () => {
    render(
      <ModalPalavrasEmbalagem
        open
        palavrasIniciais={[]}
        onOpenChange={() => undefined}
        onConfirmar={() => undefined}
      />,
    );
    expect(
      screen.getByText(
        `${PALAVRAS_EMBALAGEM_SUGERIDAS.length} palavras selecionadas`,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Selecionar todas' })).not.toBeInTheDocument();
  });

  it('mostra botão Selecionar todas após desmarcar alguma opção', () => {
    render(
      <ModalPalavrasEmbalagem
        open
        palavrasIniciais={[]}
        onOpenChange={() => undefined}
        onConfirmar={() => undefined}
      />,
    );
    const primeira = screen.getByLabelText(PALAVRAS_EMBALAGEM_SUGERIDAS[0]!);
    fireEvent.click(primeira);
    expect(screen.getByRole('button', { name: 'Selecionar todas' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar todas' }));
    expect(
      screen.getByText(
        `${PALAVRAS_EMBALAGEM_SUGERIDAS.length} palavras selecionadas`,
      ),
    ).toBeInTheDocument();
  });
});
