package com.custocerto.application.mapper;

import com.custocerto.application.dto.DespesaVariavelCreateRequest;
import com.custocerto.application.dto.DespesaVariavelResponse;
import com.custocerto.application.dto.DespesaVariavelUpdateRequest;
import com.custocerto.infrastructure.persistence.entity.DespesaVariavelEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;

@Component
public class DespesaVariavelMapper {

    public DespesaVariavelEntity toNewEntity(
            String descricao,
            DespesaVariavelCreateRequest request,
            NegocioEntity negocio,
            OffsetDateTime agora,
            UUID id
    ) {
        DespesaVariavelEntity e = new DespesaVariavelEntity();
        e.setId(id);
        e.setNegocio(negocio);
        e.setDescricao(descricao);
        e.setValor(request.valor());
        e.setFormaPagamento(request.formaPagamento());
        e.setDataCompetencia(request.dataCompetencia());
        e.setCategoria(request.categoria());
        e.setCriadoEm(agora);
        e.setAtualizadoEm(agora);
        return e;
    }

    public void applyUpdate(DespesaVariavelEntity entity, String descricao, DespesaVariavelUpdateRequest request) {
        entity.setDescricao(descricao);
        entity.setValor(request.valor());
        entity.setFormaPagamento(request.formaPagamento());
        entity.setDataCompetencia(request.dataCompetencia());
        entity.setCategoria(request.categoria());
    }

    public DespesaVariavelResponse toResponse(DespesaVariavelEntity entity) {
        LocalDate mesRef = entity.getMesReferencia() != null
                ? entity.getMesReferencia()
                : entity.getDataCompetencia().with(TemporalAdjusters.firstDayOfMonth());
        return new DespesaVariavelResponse(
                entity.getId(),
                entity.getDescricao(),
                entity.getValor(),
                entity.getFormaPagamento(),
                entity.getDataCompetencia(),
                entity.getCategoria(),
                mesRef,
                entity.getVersion(),
                entity.getCriadoEm(),
                entity.getAtualizadoEm()
        );
    }
}
