-- Impede que dois usuários compartilhem o mesmo negócio.
ALTER TABLE usuario_app
    ADD CONSTRAINT uq_usuario_app_negocio_id UNIQUE (negocio_id);
