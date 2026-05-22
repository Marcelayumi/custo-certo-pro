CREATE TABLE produto (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id                  UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    nome                        VARCHAR(300) NOT NULL,
    tipo                        tipo_produto NOT NULL,
    preco_venda                 NUMERIC(14, 4) NOT NULL CONSTRAINT chk_produto_preco_venda CHECK (preco_venda >= 0),
    custo_compra                NUMERIC(14, 4),
    rendimento                  NUMERIC(10, 2) NOT NULL DEFAULT 1 CONSTRAINT chk_produto_rendimento CHECK (rendimento >= 1),
    tempo_producao_minutos      INTEGER NOT NULL DEFAULT 0 CONSTRAINT chk_produto_tempo_producao CHECK (tempo_producao_minutos >= 0),
    categoria                   categoria_produto,
    ativo                       BOOLEAN NOT NULL DEFAULT TRUE,
    excluido_em                 TIMESTAMPTZ,
    criado_em                   TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em               TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                     BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_produto_revenda_custo_compra CHECK (
        tipo <> 'REVENDA'::tipo_produto
        OR (custo_compra IS NOT NULL AND custo_compra > 0)
    )
);

COMMENT ON TABLE produto IS 'Item vendável: unitário, receita ou revenda.';
