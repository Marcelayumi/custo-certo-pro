package com.custocerto.application.service;

import com.custocerto.application.dto.NegocioBootstrapResponse;
import com.custocerto.config.MvpTenantProperties;
import com.custocerto.domain.model.TipoLocalNegocio;
import com.custocerto.infrastructure.persistence.entity.ConfiguracaoNegocioEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.ConfiguracaoNegocioJpaRepository;
import com.custocerto.infrastructure.persistence.repository.NegocioJpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class NegocioBootstrapService {

    private final MvpTenantProperties mvpTenantProperties;
    private final NegocioJpaRepository negocioJpaRepository;
    private final ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository;

    public NegocioBootstrapService(
            MvpTenantProperties mvpTenantProperties,
            NegocioJpaRepository negocioJpaRepository,
            ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository
    ) {
        this.mvpTenantProperties = mvpTenantProperties;
        this.negocioJpaRepository = negocioJpaRepository;
        this.configuracaoNegocioJpaRepository = configuracaoNegocioJpaRepository;
    }

    @Transactional
    public NegocioBootstrapResponse bootstrapMvpNegocio() {
        OffsetDateTime now = OffsetDateTime.now();
        var existente = negocioJpaRepository.findByOwnerSubjectAndExcluidoEmIsNull(mvpTenantProperties.ownerSubject());

        if (existente.isPresent()) {
            NegocioEntity negocio = existente.get();
            garantirConfiguracao(negocio, now);
            return new NegocioBootstrapResponse(
                    negocio.getId(),
                    negocio.getNome(),
                    negocio.getOwnerSubject(),
                    false,
                    "Negócio MVP já existia; configuração garantida."
            );
        }

        NegocioEntity negocio = new NegocioEntity();
        negocio.setId(UUID.randomUUID());
        negocio.setNome(mvpTenantProperties.negocioNome());
        negocio.setOwnerSubject(mvpTenantProperties.ownerSubject());
        negocio.setAtivo(true);
        negocio.setCriadoEm(now);
        negocio.setAtualizadoEm(now);
        negocioJpaRepository.save(negocio);

        criarConfiguracaoPadrao(negocio, now);

        return new NegocioBootstrapResponse(
                negocio.getId(),
                negocio.getNome(),
                negocio.getOwnerSubject(),
                true,
                "Negócio MVP e configuração inicial criados."
        );
    }

    private void garantirConfiguracao(NegocioEntity negocio, OffsetDateTime now) {
        if (!configuracaoNegocioJpaRepository.existsById(negocio.getId())) {
            criarConfiguracaoPadrao(negocio, now);
        }
    }

    private void criarConfiguracaoPadrao(NegocioEntity negocio, OffsetDateTime now) {
        ConfiguracaoNegocioEntity config = new ConfiguracaoNegocioEntity();
        config.setNegocio(negocio);
        config.setNegocioId(negocio.getId());
        config.setSalarioProducao(BigDecimal.ZERO);
        config.setDiasProducaoMes((short) 22);
        config.setHorasProducaoDia(BigDecimal.valueOf(8));
        config.setCustoHoraTrabalho(BigDecimal.ZERO);
        config.setTipoLocal(TipoLocalNegocio.CASA);
        config.setDiasFuncionamentoMes((short) 26);
        config.setMetaFaturamentoMensal(BigDecimal.ZERO);
        config.setVolumeVendasMensalEstimado(100);
        config.setFatorPopular(BigDecimal.valueOf(2.25));
        config.setFatorMedio(BigDecimal.valueOf(3.0));
        config.setFatorPremium(BigDecimal.valueOf(4.0));
        config.setCriadoEm(now);
        config.setAtualizadoEm(now);
        configuracaoNegocioJpaRepository.save(config);
    }
}
