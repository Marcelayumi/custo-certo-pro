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
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class NegocioBootstrapService {

    private static final ConcurrentHashMap<String, Object> LOCKS = new ConcurrentHashMap<>();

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

    /**
     * Garante um {@link NegocioEntity} para o {@code sub} do JWT Supabase.
     * Cria negócio + configuração padrão na primeira vez.
     */
    @Transactional
    public NegocioBootstrapResult findOrCreateForOwnerSubject(String ownerSubject) {
        if (!StringUtils.hasText(ownerSubject)) {
            throw new IllegalArgumentException("ownerSubject é obrigatório");
        }

        var existente = negocioJpaRepository.findByOwnerSubjectAndExcluidoEmIsNull(ownerSubject);
        if (existente.isPresent()) {
            NegocioEntity negocio = existente.get();
            garantirConfiguracao(negocio, OffsetDateTime.now());
            return new NegocioBootstrapResult(negocio, false);
        }

        Object lock = LOCKS.computeIfAbsent(ownerSubject, key -> new Object());
        synchronized (lock) {
            try {
                var recheck = negocioJpaRepository.findByOwnerSubjectAndExcluidoEmIsNull(ownerSubject);
                if (recheck.isPresent()) {
                    NegocioEntity negocio = recheck.get();
                    garantirConfiguracao(negocio, OffsetDateTime.now());
                    return new NegocioBootstrapResult(negocio, false);
                }

                OffsetDateTime now = OffsetDateTime.now();
                NegocioEntity negocio = new NegocioEntity();
                negocio.setId(UUID.randomUUID());
                negocio.setNome(mvpTenantProperties.negocioNome());
                negocio.setOwnerSubject(ownerSubject);
                negocio.setAtivo(true);
                negocio.setCriadoEm(now);
                negocio.setAtualizadoEm(now);
                negocioJpaRepository.save(negocio);

                criarConfiguracaoPadrao(negocio, now);
                return new NegocioBootstrapResult(negocio, true);
            } finally {
                LOCKS.remove(ownerSubject, lock);
            }
        }
    }

    @Transactional
    public NegocioBootstrapResponse bootstrapForOwnerSubject(String ownerSubject) {
        NegocioBootstrapResult result = findOrCreateForOwnerSubject(ownerSubject);
        NegocioEntity negocio = result.negocio();
        return new NegocioBootstrapResponse(
                negocio.getId(),
                negocio.getNome(),
                negocio.getOwnerSubject(),
                result.criado(),
                result.criado()
                        ? "Negócio e configuração inicial criados para o usuário autenticado."
                        : "Negócio do usuário autenticado já existia; configuração garantida."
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
        config.setProLabore(BigDecimal.ZERO);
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
