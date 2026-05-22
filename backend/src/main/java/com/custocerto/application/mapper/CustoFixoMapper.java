package com.custocerto.application.mapper;

import com.custocerto.application.dto.CustoFixoCreateRequest;
import com.custocerto.application.dto.CustoFixoResponse;
import com.custocerto.application.dto.CustoFixoUpdateRequest;
import com.custocerto.infrastructure.persistence.entity.CustoFixoEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Component
public class CustoFixoMapper {

    public CustoFixoEntity toNewEntity(
            String nome,
            CustoFixoCreateRequest request,
            NegocioEntity negocio,
            OffsetDateTime agora,
            UUID id,
            boolean ativo,
            boolean compartilhado,
            BigDecimal percentualNegocio
    ) {
        CustoFixoEntity e = new CustoFixoEntity();
        e.setId(id);
        e.setNegocio(negocio);
        e.setNome(nome);
        e.setValorMensal(request.valorMensal());
        e.setAtivo(ativo);
        e.setCompartilhado(compartilhado);
        e.setPercentualNegocio(percentualNegocio);
        e.setExcluidoEm(null);
        e.setCriadoEm(agora);
        e.setAtualizadoEm(agora);
        return e;
    }

    public void applyUpdate(CustoFixoEntity entity, String nome, CustoFixoUpdateRequest request) {
        entity.setNome(nome);
        entity.setValorMensal(request.valorMensal());
        entity.setAtivo(request.ativo());
        entity.setCompartilhado(request.compartilhado());
        entity.setPercentualNegocio(request.percentualNegocio());
    }

    public CustoFixoResponse toResponse(CustoFixoEntity entity) {
        return new CustoFixoResponse(
                entity.getId(),
                entity.getNome(),
                entity.getValorMensal(),
                entity.isAtivo(),
                entity.isCompartilhado(),
                entity.getPercentualNegocio(),
                entity.getVersion(),
                entity.getCriadoEm(),
                entity.getAtualizadoEm()
        );
    }
}
