package com.custocerto.application.service;

import com.custocerto.infrastructure.persistence.entity.NegocioEntity;

/** Resultado da criação ou reutilização de um negócio por {@code owner_subject}. */
public record NegocioBootstrapResult(NegocioEntity negocio, boolean criado) {
}
