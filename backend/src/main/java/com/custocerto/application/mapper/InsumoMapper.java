package com.custocerto.application.mapper;

import com.custocerto.application.dto.InsumoCreateRequest;
import com.custocerto.application.dto.InsumoResponse;
import com.custocerto.application.dto.InsumoUpdateRequest;
import com.custocerto.infrastructure.persistence.entity.InsumoEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.UUID;

@Component
public class InsumoMapper {

    public InsumoEntity toNewEntity(
            String nome,
            InsumoCreateRequest request,
            NegocioEntity negocio,
            OffsetDateTime agora,
            UUID id,
            java.math.BigDecimal precoUnitarioCalculado
    ) {
        InsumoEntity e = new InsumoEntity();
        e.setId(id);
        e.setNegocio(negocio);
        e.setNome(nome);
        e.setTipo(request.tipo());
        e.setUnidadeMedida(request.unidadeMedida());
        e.setPrecoLote(request.precoLote());
        e.setQuantidadeLote(request.quantidadeLote());
        e.setPrecoUnitarioCalculado(precoUnitarioCalculado);
        e.setAtivo(true);
        e.setExcluidoEm(null);
        e.setCriadoEm(agora);
        e.setAtualizadoEm(agora);
        return e;
    }

    public void applyUpdate(InsumoEntity entity, String nome, InsumoUpdateRequest request, java.math.BigDecimal precoUnitarioCalculado) {
        entity.setNome(nome);
        entity.setTipo(request.tipo());
        entity.setUnidadeMedida(request.unidadeMedida());
        entity.setPrecoLote(request.precoLote());
        entity.setQuantidadeLote(request.quantidadeLote());
        entity.setPrecoUnitarioCalculado(precoUnitarioCalculado);
        entity.setAtivo(request.ativo());
    }

    public InsumoResponse toResponse(InsumoEntity entity) {
        return new InsumoResponse(
                entity.getId(),
                entity.getNome(),
                entity.getTipo(),
                entity.getUnidadeMedida(),
                entity.getPrecoLote(),
                entity.getQuantidadeLote(),
                entity.getPrecoUnitarioCalculado(),
                entity.isAtivo(),
                entity.getVersion(),
                entity.getCriadoEm(),
                entity.getAtualizadoEm()
        );
    }
}
