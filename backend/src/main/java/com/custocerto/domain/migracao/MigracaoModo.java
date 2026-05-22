package com.custocerto.domain.migracao;

public enum MigracaoModo {
    /** Analisa e planeja; não grava entidades de negócio nem mapa. */
    DRY_RUN,
    /** Apenas auditoria/validação (equivalente operacional ao dry-run sem plano de escrita). */
    VALIDATE_ONLY,
    /** Executa fases solicitadas (idempotente). */
    EXECUTE
}
