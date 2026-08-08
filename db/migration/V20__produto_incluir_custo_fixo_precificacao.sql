ALTER TABLE produto
    ADD COLUMN incluir_custo_fixo_precificacao BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN produto.incluir_custo_fixo_precificacao IS
    'Preferência do usuário para incluir rateio de custos fixos nos cálculos de precificação deste produto.';
