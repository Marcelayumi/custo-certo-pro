package com.custocerto.application.service;



import com.custocerto.config.security.AuthenticatedUser;

import com.custocerto.config.security.AuthenticatedUserHolder;

import com.custocerto.exception.BusinessException;

import com.custocerto.infrastructure.persistence.entity.NegocioEntity;

import com.custocerto.infrastructure.persistence.repository.NegocioJpaRepository;

import com.custocerto.infrastructure.persistence.repository.UsuarioAppJpaRepository;

import org.springframework.http.HttpStatus;

import org.springframework.stereotype.Component;



import java.util.Optional;



/**

 * Resolve o negócio ativo do tenant a partir do JWT próprio ({@code negocio_id} + {@code sub}).

 */

@Component

public class MvpNegocioResolver {



    private final AuthenticatedUserHolder authenticatedUserHolder;

    private final UsuarioAppJpaRepository usuarioAppJpaRepository;

    private final NegocioJpaRepository negocioJpaRepository;



    public MvpNegocioResolver(

            AuthenticatedUserHolder authenticatedUserHolder,

            UsuarioAppJpaRepository usuarioAppJpaRepository,

            NegocioJpaRepository negocioJpaRepository

    ) {

        this.authenticatedUserHolder = authenticatedUserHolder;

        this.usuarioAppJpaRepository = usuarioAppJpaRepository;

        this.negocioJpaRepository = negocioJpaRepository;

    }



    public Optional<String> authenticatedSubject() {

        return authenticatedUserHolder.getCurrentSubject();

    }



    public Optional<AuthenticatedUser> authenticatedUser() {

        return authenticatedUserHolder.getCurrentUser();

    }



    public NegocioEntity resolveOrThrow() {

        AuthenticatedUser user = authenticatedUserHolder.getCurrentUser()

                .orElseThrow(() -> new BusinessException(

                        "NAO_AUTENTICADO",

                        "Usuário não autenticado.",

                        HttpStatus.UNAUTHORIZED

                ));



        usuarioAppJpaRepository.findByIdAndNegocioIdAndAtivoTrue(user.userId(), user.negocioId())

                .orElseThrow(() -> new BusinessException(

                        "ACESSO_NEGADO",

                        "Token inválido para este negócio.",

                        HttpStatus.FORBIDDEN

                ));



        return negocioJpaRepository.findByIdAndExcluidoEmIsNull(user.negocioId())

                .orElseThrow(() -> new BusinessException(

                        "RECURSO_NAO_ENCONTRADO",

                        "Negócio não encontrado.",

                        HttpStatus.NOT_FOUND

                ));

    }

}


