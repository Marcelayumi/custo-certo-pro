package com.custocerto.application.port;

import java.util.UUID;

/**
 * Indica se o produto possui ficha técnica vinculada (implementação real quando o módulo existir).
 */
public interface ProdutoFichaTecnicaVinculoPort {

    boolean produtoPossuiFichaTecnica(UUID produtoId, UUID negocioId);

    boolean preparoReferenciadoEmFichaTecnica(UUID preparoProdutoId, UUID negocioId);
}
