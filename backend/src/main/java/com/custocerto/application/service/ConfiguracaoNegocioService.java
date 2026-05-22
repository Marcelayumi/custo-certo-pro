package com.custocerto.application.service;

import com.custocerto.application.dto.ConfiguracaoNegocioResponse;
import com.custocerto.application.dto.ConfiguracaoNegocioUpdateRequest;
import com.custocerto.application.mapper.ConfiguracaoNegocioMapper;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.ConfiguracaoNegocioEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.ConfiguracaoNegocioJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class ConfiguracaoNegocioService {

    private final MvpNegocioResolver mvpNegocioResolver;
    private final ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository;
    private final ConfiguracaoNegocioMapper mapper;
    private final CustoHoraTrabalhoCalculator custoHoraTrabalhoCalculator;

    public ConfiguracaoNegocioService(
            MvpNegocioResolver mvpNegocioResolver,
            ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository,
            ConfiguracaoNegocioMapper mapper,
            CustoHoraTrabalhoCalculator custoHoraTrabalhoCalculator
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.configuracaoNegocioJpaRepository = configuracaoNegocioJpaRepository;
        this.mapper = mapper;
        this.custoHoraTrabalhoCalculator = custoHoraTrabalhoCalculator;
    }

    @Transactional(readOnly = true)
    public ConfiguracaoNegocioResponse obterConfiguracaoMvp() {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        ConfiguracaoNegocioEntity config = buscarConfiguracao(negocio.getId());
        return mapper.toResponse(config);
    }

    @Transactional
    public ConfiguracaoNegocioResponse atualizarConfiguracaoMvp(ConfiguracaoNegocioUpdateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        ConfiguracaoNegocioEntity config = buscarConfiguracao(negocio.getId());

        if (request.version() != null && !request.version().equals(config.getVersion())) {
            throw new BusinessException(
                    "CONFLITO_VERSAO",
                    "Esta configuração foi alterada por outra sessão. Atualize a tela e tente novamente.",
                    HttpStatus.CONFLICT
            );
        }

        mapper.applyUpdate(config, request);
        config.setCustoHoraTrabalho(custoHoraTrabalhoCalculator.calcular(
                config.getSalarioProducao(),
                config.getDiasProducaoMes(),
                config.getHorasProducaoDia()
        ));
        config.setAtualizadoEm(OffsetDateTime.now());

        ConfiguracaoNegocioEntity salva = configuracaoNegocioJpaRepository.save(config);
        return mapper.toResponse(salva);
    }

    private ConfiguracaoNegocioEntity buscarConfiguracao(UUID negocioId) {
        return configuracaoNegocioJpaRepository.findByIdWithNegocio(negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Configuração do negócio não encontrada. Execute POST /api/v1/negocios/bootstrap.",
                        HttpStatus.NOT_FOUND
                ));
    }
}
