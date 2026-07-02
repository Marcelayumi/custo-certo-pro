-- Tokens de recuperação de senha (uso único, com expiração).

CREATE TABLE password_reset_token (
    id              UUID PRIMARY KEY,
    usuario_id      UUID NOT NULL REFERENCES usuario_app (id) ON DELETE CASCADE,
    token_hash      VARCHAR(64) NOT NULL,
    expira_em       TIMESTAMPTZ NOT NULL,
    usado_em        TIMESTAMPTZ,
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_password_reset_token_hash UNIQUE (token_hash)
);

CREATE INDEX idx_password_reset_token_usuario ON password_reset_token (usuario_id);
CREATE INDEX idx_password_reset_token_expira ON password_reset_token (expira_em) WHERE usado_em IS NULL;

COMMENT ON TABLE password_reset_token IS 'Token de redefinição de senha (hash SHA-256, uso único).';
COMMENT ON COLUMN password_reset_token.token_hash IS 'SHA-256 hex do token enviado por e-mail — nunca armazenar o token em texto puro.';
