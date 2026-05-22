package com.custocerto.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Leitura Supabase (PostgREST) para auditoria e migração controlada.
 * Configure {@code SUPABASE_URL} e {@code SUPABASE_SERVICE_KEY} (ou anon com RLS adequado).
 */
@ConfigurationProperties(prefix = "custocerto.migracao")
public record MigracaoProperties(
        boolean enabled,
        String supabaseUrl,
        String supabaseKey,
        /** Filtra linhas por user_id quando multi-tenant Supabase estiver ativo. */
        UUID supabaseUserId,
        BigDecimal custoToleranciaAbsoluta,
        BigDecimal custoToleranciaPercentual
) {
    public boolean isConfigured() {
        return enabled
                && supabaseUrl != null
                && !supabaseUrl.isBlank()
                && supabaseKey != null
                && !supabaseKey.isBlank();
    }
}
