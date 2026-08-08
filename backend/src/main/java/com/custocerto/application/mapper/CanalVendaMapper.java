package com.custocerto.application.mapper;

import com.custocerto.application.dto.CanalVendaCreateRequest;
import com.custocerto.application.dto.CanalVendaResponse;
import com.custocerto.application.dto.CanalVendaUpdateRequest;
import com.custocerto.domain.model.TipoCanalVenda;
import com.custocerto.infrastructure.persistence.entity.CanalVendaEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Component
public class CanalVendaMapper {

    public CanalVendaEntity toNewEntity(
            String nome,
            TipoCanalVenda tipo,
            BigDecimal taxaPercentual,
            BigDecimal taxaFixa,
            boolean ativo,
            NegocioEntity negocio,
            OffsetDateTime agora,
            UUID id
    ) {
        CanalVendaEntity entity = new CanalVendaEntity();
        entity.setId(id);
        entity.setNegocio(negocio);
        entity.setNome(nome);
        entity.setTipo(tipo);
        entity.setTaxaPercentual(taxaPercentual);
        entity.setTaxaFixa(taxaFixa);
        entity.setAtivo(ativo);
        entity.setExcluidoEm(null);
        entity.setCriadoEm(agora);
        entity.setAtualizadoEm(agora);
        return entity;
    }

    public void applyUpdate(
            CanalVendaEntity entity,
            String nome,
            TipoCanalVenda tipo,
            BigDecimal taxaPercentual,
            BigDecimal taxaFixa,
            boolean ativo
    ) {
        entity.setNome(nome);
        entity.setTipo(tipo);
        entity.setTaxaPercentual(taxaPercentual);
        entity.setTaxaFixa(taxaFixa);
        entity.setAtivo(ativo);
    }

    public CanalVendaResponse toResponse(CanalVendaEntity entity) {
        return new CanalVendaResponse(
                entity.getId(),
                entity.getTipo(),
                entity.getNome(),
                entity.getTaxaPercentual(),
                entity.getTaxaFixa(),
                entity.isAtivo(),
                entity.getVersion(),
                entity.getCriadoEm(),
                entity.getAtualizadoEm()
        );
    }

    public String nomePadraoParaTipo(TipoCanalVenda tipo) {
        return switch (tipo) {
            case BALCAO -> "Balcão";
            case IFOOD -> "iFood";
            case WHATSAPP -> "WhatsApp";
            case DELIVERY -> "Delivery";
            case REVENDA -> "Revenda";
            case OUTRO -> "Outro";
        };
    }

    public String resolverNome(CanalVendaCreateRequest request) {
        if (request.nome() != null && !request.nome().trim().isEmpty()) {
            return request.nome().trim();
        }
        return nomePadraoParaTipo(request.tipo());
    }

    public String resolverNome(CanalVendaUpdateRequest request) {
        if (request.nome() != null && !request.nome().trim().isEmpty()) {
            return request.nome().trim();
        }
        return nomePadraoParaTipo(request.tipo());
    }
}
