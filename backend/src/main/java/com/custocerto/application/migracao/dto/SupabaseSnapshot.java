package com.custocerto.application.migracao.dto;

import java.util.List;

public record SupabaseSnapshot(
        List<SupabaseIngredienteRow> ingredientes,
        List<SupabaseProdutoRow> produtos,
        List<SupabaseFichaTecnicaRow> fichasTecnicas,
        List<SupabaseItemFichaRow> itensFichaTecnica,
        boolean supabaseDisponivel,
        String mensagemOrigem
) {
    public static SupabaseSnapshot vazio(String mensagem) {
        return new SupabaseSnapshot(List.of(), List.of(), List.of(), List.of(), false, mensagem);
    }
}
