package com.custocerto.infrastructure.persistence.adapter;

import com.custocerto.application.port.ProdutoFichaTecnicaVinculoPort;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class ProdutoFichaTecnicaVinculoJpaAdapter implements ProdutoFichaTecnicaVinculoPort {

    private final FichaTecnicaJpaRepository fichaTecnicaJpaRepository;

    public ProdutoFichaTecnicaVinculoJpaAdapter(FichaTecnicaJpaRepository fichaTecnicaJpaRepository) {
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
    }

    @Override
    public boolean produtoPossuiFichaTecnica(UUID produtoId, UUID negocioId) {
        return fichaTecnicaJpaRepository.existsByProduto_IdAndNegocio_Id(produtoId, negocioId);
    }
}
