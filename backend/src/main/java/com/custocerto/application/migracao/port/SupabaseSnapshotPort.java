package com.custocerto.application.migracao.port;

import com.custocerto.application.migracao.dto.SupabaseSnapshot;

/**
 * Carrega snapshot read-only das tabelas legado no Supabase (PostgREST).
 */
public interface SupabaseSnapshotPort {

    SupabaseSnapshot carregarSnapshot();
}
