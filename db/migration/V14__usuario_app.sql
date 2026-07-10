-- Usuários da aplicação (auth própria Java — independente do Supabase Auth).

CREATE TABLE usuario_app (
    id              UUID PRIMARY KEY,
    email           VARCHAR(320) NOT NULL,
    senha_hash      VARCHAR(255) NOT NULL,
    nome            VARCHAR(200) NOT NULL,
    negocio_id      UUID NOT NULL REFERENCES negocio (id) ON DELETE RESTRICT,
    ativo           BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_usuario_app_email UNIQUE (email)
);

CREATE INDEX idx_usuario_app_negocio ON usuario_app (negocio_id);

COMMENT ON TABLE usuario_app IS 'Conta de acesso ao CustoCerto (email/senha, JWT próprio).';
COMMENT ON COLUMN usuario_app.negocio_id IS 'Tenant 1:1 no MVP — um usuário, um negócio.';
