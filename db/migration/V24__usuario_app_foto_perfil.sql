-- Foto de perfil do usuário (data URL base64; limite validado na API ~2 MB).

ALTER TABLE usuario_app
    ADD COLUMN foto_perfil TEXT NULL;

COMMENT ON COLUMN usuario_app.foto_perfil IS
    'Foto de perfil como data URL (image/*;base64,...). Null = sem foto (exibe iniciais).';
