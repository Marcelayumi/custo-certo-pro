package com.custocerto.application.port;

import java.util.UUID;

/**
 * Consulta se o insumo está referenciado em ficha técnica (implementação real quando o módulo existir).
 */
public interface InsumoFichaTecnicaVinculoPort {

    boolean insumoReferenciadoEmFichaTecnicaAtiva(UUID insumoId, UUID negocioId);
}
