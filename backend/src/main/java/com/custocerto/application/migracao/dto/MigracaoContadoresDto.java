package com.custocerto.application.migracao.dto;

public record MigracaoContadoresDto(
        int supabaseIngredientes,
        int supabaseProdutos,
        int supabaseFichas,
        int supabaseItensFicha,
        int javaInsumos,
        int javaProdutos,
        int javaFichas,
        int javaItensFicha,
        int mapaRegistros,
        int inconsistenciasInfo,
        int inconsistenciasWarning,
        int inconsistenciasBlocker,
        int planejadoInserir,
        int planejadoIgnorar,
        int planejadoMapearExistente,
        int executadoInserir,
        int executadoIgnorar
) {
    public static MigracaoContadoresDto zerado() {
        return new MigracaoContadoresDto(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }
}
