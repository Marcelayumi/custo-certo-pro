package com.custocerto.application.mapper;

import com.custocerto.application.dto.TaxaVendaCreateRequest;
import com.custocerto.application.dto.TaxaVendaResponse;
import com.custocerto.application.dto.TaxaVendaUpdateRequest;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.TaxaVendaEntity;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.UUID;

@Component
public class TaxaVendaMapper {

    public TaxaVendaEntity toNewEntity(
            String nome,
            TaxaVendaCreateRequest request,
            NegocioEntity negocio,
            OffsetDateTime agora,
            UUID id,
            boolean ativa
    ) {
        TaxaVendaEntity e = new TaxaVendaEntity();
        e.setId(id);
        e.setNegocio(negocio);
        e.setNome(nome);
        e.setTipo(request.tipo());
        e.setValor(request.valor());
        e.setAtiva(ativa);
        e.setExcluidoEm(null);
        e.setCriadoEm(agora);
        e.setAtualizadoEm(agora);
        return e;
    }

    public void applyUpdate(TaxaVendaEntity entity, String nome, TaxaVendaUpdateRequest request) {
        entity.setNome(nome);
        entity.setTipo(request.tipo());
        entity.setValor(request.valor());
        entity.setAtiva(request.ativa());
    }

    public TaxaVendaResponse toResponse(TaxaVendaEntity entity) {
        return new TaxaVendaResponse(
                entity.getId(),
                entity.getNome(),
                entity.getTipo(),
                entity.getValor(),
                entity.isAtiva(),
                entity.getVersion(),
                entity.getCriadoEm(),
                entity.getAtualizadoEm()
        );
    }
}
