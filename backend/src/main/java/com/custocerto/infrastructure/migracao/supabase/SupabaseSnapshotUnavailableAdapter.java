package com.custocerto.infrastructure.migracao.supabase;

import com.custocerto.application.migracao.dto.SupabaseSnapshot;
import com.custocerto.application.migracao.port.SupabaseSnapshotPort;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(prefix = "custocerto.migracao", name = "enabled", havingValue = "false", matchIfMissing = true)
public class SupabaseSnapshotUnavailableAdapter implements SupabaseSnapshotPort {

    @Override
    public SupabaseSnapshot carregarSnapshot() {
        return SupabaseSnapshot.vazio(
                "Migracao Supabase desabilitada. Defina custocerto.migracao.enabled=true e URL/key."
        );
    }
}
