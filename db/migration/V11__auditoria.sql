CREATE TABLE auditoria_evento (
    id              BIGSERIAL PRIMARY KEY,
    negocio_id      UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    entidade        VARCHAR(100) NOT NULL,
    entidade_id     UUID NOT NULL,
    acao            VARCHAR(20) NOT NULL,
    payload_antes   JSONB,
    payload_depois  JSONB,
    autor_subject     VARCHAR(255),
    ocorrido_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_auditoria_acao CHECK (char_length(acao) >= 1)
);

COMMENT ON TABLE auditoria_evento IS 'Trilha genérica de alterações por negócio (append-only).';
