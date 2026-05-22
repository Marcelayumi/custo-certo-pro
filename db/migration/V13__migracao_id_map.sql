-- Mapeamento Supabase → PostgreSQL Java (rastreabilidade, reexecução idempotente, rollback lógico).

CREATE TABLE migracao_id_map (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id      UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    entidade        VARCHAR(40) NOT NULL,
    supabase_id     UUID NOT NULL,
    java_id         UUID NOT NULL,
    metodo          VARCHAR(30) NOT NULL,
    checksum        VARCHAR(64),
    migrado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_migracao_map_neg_ent_supabase UNIQUE (negocio_id, entidade, supabase_id),
    CONSTRAINT uq_migracao_map_neg_ent_java UNIQUE (negocio_id, entidade, java_id),
    CONSTRAINT chk_migracao_map_entidade CHECK (
        entidade IN ('INGREDIENTE', 'PRODUTO', 'FICHA_TECNICA', 'FICHA_TECNICA_ITEM')
    ),
    CONSTRAINT chk_migracao_map_metodo CHECK (
        metodo IN ('UUID_PRESERVADO', 'JA_EXISTENTE', 'MANUAL', 'MATCH_NOME')
    )
);

CREATE INDEX idx_migracao_map_negocio_entidade ON migracao_id_map (negocio_id, entidade);
CREATE INDEX idx_migracao_map_supabase ON migracao_id_map (negocio_id, supabase_id);
CREATE INDEX idx_migracao_map_java ON migracao_id_map (negocio_id, java_id);

COMMENT ON TABLE migracao_id_map IS 'De-para UUID Supabase ↔ Java por negócio; base para migração idempotente e auditoria.';
