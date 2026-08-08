package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.FichaTecnicaItemEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface FichaTecnicaItemJpaRepository extends JpaRepository<FichaTecnicaItemEntity, UUID> {

    void deleteByFichaTecnica_Id(UUID fichaTecnicaId);

    List<FichaTecnicaItemEntity> findAllByFichaTecnica_IdOrderByOrdemAsc(UUID fichaTecnicaId);

    @Query("SELECT CASE WHEN COUNT(e) > 0 THEN true ELSE false END FROM FichaTecnicaItemEntity e WHERE e.insumo.id = :insumoId AND e.fichaTecnica.negocio.id = :negocioId")
    boolean existsVinculoAtivo(@Param("insumoId") UUID insumoId, @Param("negocioId") UUID negocioId);

    @Query("""
            SELECT CASE WHEN COUNT(e) > 0 THEN true ELSE false END
            FROM FichaTecnicaItemEntity e
            WHERE e.preparoProduto.id = :preparoProdutoId
              AND e.fichaTecnica.negocio.id = :negocioId
            """)
    boolean existsPreparoReferenciado(
            @Param("preparoProdutoId") UUID preparoProdutoId,
            @Param("negocioId") UUID negocioId
    );

    /**
     * Produtos cuja ficha usa o insumo diretamente ou via base de produção (preparo)
     * que contém o insumo na composição.
     */
    @Query("""
            SELECT DISTINCT f.produto.id
            FROM FichaTecnicaItemEntity i
            JOIN i.fichaTecnica f
            WHERE f.negocio.id = :negocioId
              AND (
                i.insumo.id = :insumoId
                OR i.preparoProduto.id IN (
                    SELECT fp.produto.id
                    FROM FichaTecnicaItemEntity ip
                    JOIN ip.fichaTecnica fp
                    WHERE ip.insumo.id = :insumoId
                      AND fp.negocio.id = :negocioId
                )
              )
            """)
    List<UUID> findProdutoIdsDependentesDeInsumo(
            @Param("insumoId") UUID insumoId,
            @Param("negocioId") UUID negocioId
    );

    @Query("""
            SELECT DISTINCT f.produto.id
            FROM FichaTecnicaItemEntity i
            JOIN i.fichaTecnica f
            WHERE f.negocio.id = :negocioId
              AND i.preparoProduto.id = :preparoProdutoId
            """)
    List<UUID> findProdutoIdsDependentesDePreparo(
            @Param("preparoProdutoId") UUID preparoProdutoId,
            @Param("negocioId") UUID negocioId
    );

    @Query(
            value = """
                    SELECT i.ficha_tecnica_id AS fichaTecnicaId,
                           COUNT(i.id) AS quantidadeItens,
                           SUM(CASE WHEN i.tipo_item = 'EMBALAGEM' THEN 1 ELSE 0 END) AS quantidadeEmbalagem
                    FROM ficha_tecnica_item i
                    JOIN ficha_tecnica f ON f.id = i.ficha_tecnica_id
                    WHERE f.negocio_id = :negocioId
                    GROUP BY i.ficha_tecnica_id
                    """,
            nativeQuery = true
    )
    List<FichaTecnicaItemStatsProjection> aggregateStatsByNegocio(@Param("negocioId") UUID negocioId);
}
