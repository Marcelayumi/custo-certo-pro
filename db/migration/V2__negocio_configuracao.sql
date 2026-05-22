-- Tipos enumerados de domínio (compartilhados pelas demais migrações).

CREATE TYPE tipo_local_negocio AS ENUM ('CASA', 'COMERCIAL');

CREATE TYPE tipo_insumo AS ENUM ('INGREDIENTE', 'EMBALAGEM');

CREATE TYPE unidade_medida AS ENUM ('G', 'ML', 'UNIDADE');

CREATE TYPE tipo_produto AS ENUM ('UNITARIO', 'RECEITA', 'REVENDA');

CREATE TYPE categoria_produto AS ENUM ('DOCE', 'SALGADO');

CREATE TYPE tipo_taxa_venda AS ENUM ('PERCENTUAL_SOBRE_PRECO', 'VALOR_FIXO_POR_UNIDADE');

CREATE TYPE forma_pagamento AS ENUM ('CREDITO', 'DEBITO', 'PIX', 'DINHEIRO');

-- Agregado raiz multi-tenant

CREATE TABLE negocio (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome                VARCHAR(200) NOT NULL,
    owner_subject       VARCHAR(255) NOT NULL,
    ativo               BOOLEAN NOT NULL DEFAULT TRUE,
    excluido_em         TIMESTAMPTZ,
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    version             BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT uq_negocio_owner_subject UNIQUE (owner_subject)
);

CREATE INDEX idx_negocio_ativo ON negocio (ativo) WHERE excluido_em IS NULL;

COMMENT ON TABLE negocio IS 'Workspace / tenant lógico do CustoCerto.';

-- Configuração 1:1 com negócio

CREATE TABLE configuracao_negocio (
    negocio_id                      UUID PRIMARY KEY
        REFERENCES negocio (id) ON DELETE CASCADE,
    salario_producao                NUMERIC(14, 4) NOT NULL DEFAULT 0,
    dias_producao_mes               SMALLINT NOT NULL DEFAULT 22
        CONSTRAINT chk_config_dias_producao CHECK (dias_producao_mes >= 1 AND dias_producao_mes <= 31),
    horas_producao_dia              NUMERIC(5, 2) NOT NULL DEFAULT 8
        CONSTRAINT chk_config_horas_producao CHECK (horas_producao_dia > 0),
    custo_hora_trabalho            NUMERIC(14, 4) NOT NULL DEFAULT 0,
    tipo_local                      tipo_local_negocio NOT NULL DEFAULT 'CASA',
    dias_funcionamento_mes          SMALLINT NOT NULL DEFAULT 26
        CONSTRAINT chk_config_dias_funcionamento CHECK (dias_funcionamento_mes >= 1 AND dias_funcionamento_mes <= 31),
    meta_faturamento_mensal         NUMERIC(14, 4) NOT NULL DEFAULT 0,
    volume_vendas_mensal_estimado   INTEGER NOT NULL DEFAULT 100
        CONSTRAINT chk_config_volume_vendas CHECK (volume_vendas_mensal_estimado >= 1),
    fator_popular                   NUMERIC(6, 3),
    fator_medio                     NUMERIC(6, 3),
    fator_premium                   NUMERIC(6, 3),
    criado_em                       TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em                   TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                         BIGINT NOT NULL DEFAULT 0
);

COMMENT ON TABLE configuracao_negocio IS 'Parâmetros únicos de jornada, meta, volume e tipo de local por negócio.';
