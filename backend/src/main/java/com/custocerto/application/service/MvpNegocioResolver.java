package com.custocerto.application.service;

import com.custocerto.config.MvpTenantProperties;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.NegocioJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Resolve o negócio ativo do MVP via {@code custocerto.mvp.owner-subject}.
 * Substituir por extração do subject JWT quando autenticação estiver disponível.
 */
@Component
public class MvpNegocioResolver {

    private final MvpTenantProperties mvpTenantProperties;
    private final NegocioJpaRepository negocioJpaRepository;

    public MvpNegocioResolver(MvpTenantProperties mvpTenantProperties, NegocioJpaRepository negocioJpaRepository) {
        this.mvpTenantProperties = mvpTenantProperties;
        this.negocioJpaRepository = negocioJpaRepository;
    }

    public NegocioEntity resolveOrThrow() {
        return negocioJpaRepository
                .findByOwnerSubjectAndExcluidoEmIsNull(mvpTenantProperties.ownerSubject())
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Negócio MVP não encontrado. Execute POST /api/v1/negocios/bootstrap antes de usar a API.",
                        HttpStatus.NOT_FOUND
                ));
    }
}
