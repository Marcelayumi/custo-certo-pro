package com.custocerto.application.dto;

import jakarta.validation.constraints.NotBlank;

public record FotoPerfilUpdateRequest(
        @NotBlank String dataUrl
) {
}
