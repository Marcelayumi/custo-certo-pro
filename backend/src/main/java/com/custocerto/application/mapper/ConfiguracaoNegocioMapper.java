package com.custocerto.application.mapper;

import com.custocerto.application.dto.ConfiguracaoNegocioResponse;
import com.custocerto.application.dto.ConfiguracaoNegocioUpdateRequest;
import com.custocerto.infrastructure.persistence.entity.ConfiguracaoNegocioEntity;
import org.springframework.stereotype.Component;

@Component
public class ConfiguracaoNegocioMapper {

    public ConfiguracaoNegocioResponse toResponse(ConfiguracaoNegocioEntity entity) {
        return new ConfiguracaoNegocioResponse(
                entity.getNegocioId(),
                entity.getNegocio() != null ? entity.getNegocio().getNome() : null,
                entity.getSalarioProducao(),
                entity.getProLabore() != null ? entity.getProLabore() : java.math.BigDecimal.ZERO,
                entity.getDiasProducaoMes(),
                entity.getHorasProducaoDia(),
                entity.getCustoHoraTrabalho(),
                entity.getTipoLocal(),
                entity.getDiasFuncionamentoMes(),
                entity.getMetaFaturamentoMensal(),
                entity.getVolumeVendasMensalEstimado(),
                entity.getFatorPopular(),
                entity.getFatorMedio(),
                entity.getFatorPremium(),
                entity.getVersion(),
                entity.getAtualizadoEm()
        );
    }

    public void applyUpdate(ConfiguracaoNegocioEntity entity, ConfiguracaoNegocioUpdateRequest request) {
        entity.setSalarioProducao(request.salarioProducao());
        entity.setProLabore(request.proLabore());
        entity.setDiasProducaoMes(request.diasProducaoMes());
        entity.setHorasProducaoDia(request.horasProducaoDia());
        entity.setTipoLocal(request.tipoLocal());
        entity.setDiasFuncionamentoMes(request.diasFuncionamentoMes());
        entity.setMetaFaturamentoMensal(request.metaFaturamentoMensal());
        entity.setVolumeVendasMensalEstimado(request.volumeVendasMensalEstimado());
        entity.setFatorPopular(request.fatorPopular());
        entity.setFatorMedio(request.fatorMedio());
        entity.setFatorPremium(request.fatorPremium());
    }
}
