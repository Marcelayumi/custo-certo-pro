package com.custocerto.infrastructure.migracao.supabase;

import com.custocerto.application.migracao.dto.SupabaseFichaTecnicaRow;
import com.custocerto.application.migracao.dto.SupabaseIngredienteRow;
import com.custocerto.application.migracao.dto.SupabaseItemFichaRow;
import com.custocerto.application.migracao.dto.SupabaseProdutoRow;
import com.custocerto.application.migracao.dto.SupabaseSnapshot;
import com.custocerto.application.migracao.port.SupabaseSnapshotPort;
import com.custocerto.config.MigracaoProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Component
@ConditionalOnProperty(prefix = "custocerto.migracao", name = "enabled", havingValue = "true")
public class SupabaseRestSnapshotAdapter implements SupabaseSnapshotPort {

    private static final Logger log = LoggerFactory.getLogger(SupabaseRestSnapshotAdapter.class);

    private final MigracaoProperties properties;
    private final RestClient restClient;

    public SupabaseRestSnapshotAdapter(MigracaoProperties properties) {
        this.properties = properties;
        String base = properties.supabaseUrl().trim().replaceAll("/$", "");
        this.restClient = RestClient.builder()
                .baseUrl(base + "/rest/v1")
                .defaultHeader("apikey", properties.supabaseKey())
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + properties.supabaseKey())
                .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                .build();
    }

    @Override
    public SupabaseSnapshot carregarSnapshot() {
        if (!properties.isConfigured()) {
            return SupabaseSnapshot.vazio("Migracao Supabase nao configurada (custocerto.migracao.enabled/url/key)");
        }
        try {
            List<SupabaseIngredienteRow> ingredientes = fetch("ingredientes", SupabaseIngredienteRow[].class);
            List<SupabaseProdutoRow> produtos = fetch("produtos", SupabaseProdutoRow[].class);
            List<SupabaseFichaTecnicaRow> fichas = fetch("fichas_tecnicas", SupabaseFichaTecnicaRow[].class);
            List<SupabaseItemFichaRow> itens = fetch("itens_ficha_tecnica", SupabaseItemFichaRow[].class);
            log.info(
                    "[migracao] Snapshot Supabase: ingredientes={}, produtos={}, fichas={}, itens={}",
                    ingredientes.size(),
                    produtos.size(),
                    fichas.size(),
                    itens.size()
            );
            return new SupabaseSnapshot(
                    ingredientes,
                    produtos,
                    fichas,
                    itens,
                    true,
                    "PostgREST " + properties.supabaseUrl()
            );
        } catch (RestClientException ex) {
            log.error("[migracao] Falha ao carregar snapshot Supabase", ex);
            return SupabaseSnapshot.vazio("Erro Supabase: " + ex.getMessage());
        }
    }

    private <T> List<T> fetch(String table, Class<T[]> arrayType) {
        RestClient.RequestHeadersSpec<?> spec = restClient.get()
                .uri(uriBuilder -> {
                    var b = uriBuilder.path("/" + table).queryParam("select", "*");
                    UUID userFilter = properties.supabaseUserId();
                    if (userFilter != null) {
                        b = b.queryParam("user_id", "eq." + userFilter);
                    }
                    return b.build();
                });
        T[] body = spec.retrieve().body(arrayType);
        if (body == null) {
            return List.of();
        }
        return Arrays.asList(body);
    }
}
