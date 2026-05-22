package com.custocerto.application.mapper;

import com.custocerto.application.dto.FaturamentoDiarioResponse;
import com.custocerto.infrastructure.persistence.entity.FaturamentoDiarioEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Component
public class FaturamentoDiarioMapper {

    public FaturamentoDiarioEntity toNewEntity(
            NegocioEntity negocio,
            LocalDate dia,
            BigDecimal valorTotal,
            boolean detalharPagamento,
            BigDecimal valorCredito,
            BigDecimal valorDebito,
            BigDecimal valorPix,
            BigDecimal valorDinheiro,
            OffsetDateTime agora,
            UUID id
    ) {
        FaturamentoDiarioEntity e = new FaturamentoDiarioEntity();
        e.setId(id);
        e.setNegocio(negocio);
        e.setDia(dia);
        e.setValorTotal(valorTotal);
        e.setDetalharPagamento(detalharPagamento);
        e.setValorCredito(valorCredito);
        e.setValorDebito(valorDebito);
        e.setValorPix(valorPix);
        e.setValorDinheiro(valorDinheiro);
        e.setCriadoEm(agora);
        e.setAtualizadoEm(agora);
        return e;
    }

    public void aplicarValores(
            FaturamentoDiarioEntity entity,
            BigDecimal valorTotal,
            boolean detalharPagamento,
            BigDecimal valorCredito,
            BigDecimal valorDebito,
            BigDecimal valorPix,
            BigDecimal valorDinheiro,
            OffsetDateTime agora
    ) {
        entity.setValorTotal(valorTotal);
        entity.setDetalharPagamento(detalharPagamento);
        entity.setValorCredito(valorCredito);
        entity.setValorDebito(valorDebito);
        entity.setValorPix(valorPix);
        entity.setValorDinheiro(valorDinheiro);
        entity.setAtualizadoEm(agora);
    }

    public FaturamentoDiarioResponse toResponse(FaturamentoDiarioEntity entity) {
        return new FaturamentoDiarioResponse(
                entity.getId(),
                entity.getDia(),
                entity.getValorTotal(),
                entity.isDetalharPagamento(),
                entity.getValorCredito(),
                entity.getValorDebito(),
                entity.getValorPix(),
                entity.getValorDinheiro(),
                entity.getVersion(),
                entity.getCriadoEm(),
                entity.getAtualizadoEm()
        );
    }
}
