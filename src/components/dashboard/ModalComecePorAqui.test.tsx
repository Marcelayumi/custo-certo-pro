import { fireEvent, render, screen } from '@testing-library/react';
import { ModalComecePorAqui } from '@/components/dashboard/ModalComecePorAqui';

describe('ModalComecePorAqui', () => {
  it('mostra os dois caminhos de onboarding', () => {
    render(
      <ModalComecePorAqui
        aberto
        onAbertoChange={() => {}}
        onComecarCadastro={() => {}}
        onImportarPlanilha={() => {}}
      />,
    );

    expect(screen.getByText(/Comece do jeito que for mais fácil/i)).toBeInTheDocument();
    expect(screen.getByText('Importar minha planilha')).toBeInTheDocument();
    expect(screen.getByText('Cadastrar passo a passo')).toBeInTheDocument();
    expect(screen.getByText('Ingredientes e embalagens')).toBeInTheDocument();
    expect(screen.getByText('Custos e configurações')).toBeInTheDocument();
  });

  it('aciona a Central de Importacao pelo CTA de importar', () => {
    const onAbertoChange = vi.fn();
    const onImportarPlanilha = vi.fn();

    render(
      <ModalComecePorAqui
        aberto
        onAbertoChange={onAbertoChange}
        onComecarCadastro={() => {}}
        onImportarPlanilha={onImportarPlanilha}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Importar planilha/i }));

    expect(onAbertoChange).toHaveBeenCalledWith(false);
    expect(onImportarPlanilha).toHaveBeenCalledTimes(1);
  });

  it('preserva o CTA manual atual pelo caminho de cadastro', () => {
    const onAbertoChange = vi.fn();
    const onComecarCadastro = vi.fn();

    render(
      <ModalComecePorAqui
        aberto
        onAbertoChange={onAbertoChange}
        onComecarCadastro={onComecarCadastro}
        onImportarPlanilha={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Comecar cadastro/i }));

    expect(onAbertoChange).toHaveBeenCalledWith(false);
    expect(onComecarCadastro).toHaveBeenCalledTimes(1);
  });

  it('continua fechando pelo X', () => {
    const onAbertoChange = vi.fn();

    render(
      <ModalComecePorAqui
        aberto
        onAbertoChange={onAbertoChange}
        onComecarCadastro={() => {}}
        onImportarPlanilha={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /close/i }));

    expect(onAbertoChange).toHaveBeenCalledWith(false);
  });
});
