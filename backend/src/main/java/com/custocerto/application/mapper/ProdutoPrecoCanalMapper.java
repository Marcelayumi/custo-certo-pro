package com.custocerto.application.mapper;

import com.custocerto.application.dto.ProdutoPrecoCanalItemResponse;
import com.custocerto.infrastructure.persistence.entity.CanalVendaEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoPrecoCanalEntity;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

@Component
public class ProdutoPrecoCanalMapper {

    private final CanalVendaMapper canalVendaMapper;

    public ProdutoPrecoCanalMapper(CanalVendaMapper canalVendaMapper) {
        this.canalVendaMapper = canalVendaMapper;
    }

    public ProdutoPrecoCanalItemResponse toItemResponse(
            CanalVendaEntity canal,
            ProdutoPrecoCanalEntity precoSalvo,
            BigDecimal precoSugeridoAtual
    ) {
        if (precoSalvo != null) {
            return new ProdutoPrecoCanalItemResponse(
                    canalVendaMapper.toResponse(canal),
                    precoSalvo.getPrecoBaseReferencia(),
                    precoSugeridoAtual,
                    precoSalvo.getPrecoSalvo(),
                    precoSalvo.getUltimoReajusteEm(),
                    precoSalvo.getVersion()
            );
        }

        return new ProdutoPrecoCanalItemResponse(
                canalVendaMapper.toResponse(canal),
                null,
                precoSugeridoAtual,
                null,
                null,
                null
        );
    }
}
