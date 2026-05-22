package com.custocerto.infrastructure.persistence.adapter;

import com.custocerto.application.port.InsumoFichaTecnicaVinculoPort;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class InsumoFichaTecnicaVinculoJpaAdapter implements InsumoFichaTecnicaVinculoPort {

    private final FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;

    public InsumoFichaTecnicaVinculoJpaAdapter(FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository) {
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
    }

    @Override
    public boolean insumoReferenciadoEmFichaTecnicaAtiva(UUID insumoId, UUID negocioId) {
        return fichaTecnicaItemJpaRepository.existsVinculoAtivo(insumoId, negocioId);
    }
}
