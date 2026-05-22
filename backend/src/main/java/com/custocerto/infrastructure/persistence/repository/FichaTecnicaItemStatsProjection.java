package com.custocerto.infrastructure.persistence.repository;

import java.util.UUID;

/** Agregados por ficha para listagem. */
public interface FichaTecnicaItemStatsProjection {

    UUID getFichaTecnicaId();

    long getQuantidadeItens();

    long getQuantidadeEmbalagem();
}
