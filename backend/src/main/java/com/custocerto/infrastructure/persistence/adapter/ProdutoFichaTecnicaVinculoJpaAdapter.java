package com.custocerto.infrastructure.persistence.adapter;

import com.custocerto.application.port.ProdutoFichaTecnicaVinculoPort;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class ProdutoFichaTecnicaVinculoJpaAdapter implements ProdutoFichaTecnicaVinculoPort {

    private final FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    private final FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;

    public ProdutoFichaTecnicaVinculoJpaAdapter(
            FichaTecnicaJpaRepository fichaTecnicaJpaRepository,
            FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository
    ) {
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
    }

    @Override
    public boolean produtoPossuiFichaTecnica(UUID produtoId, UUID negocioId) {
        return fichaTecnicaJpaRepository.existsByProduto_IdAndNegocio_Id(produtoId, negocioId);
    }

    @Override
    public boolean preparoReferenciadoEmFichaTecnica(UUID preparoProdutoId, UUID negocioId) {
        return fichaTecnicaItemJpaRepository.existsPreparoReferenciado(preparoProdutoId, negocioId);
    }
}
