package com.custocerto.application.mapper;

import com.custocerto.application.dto.ProdutoCreateRequest;
import com.custocerto.application.dto.ProdutoResponse;
import com.custocerto.application.dto.ProdutoUpdateRequest;
import com.custocerto.domain.model.TipoProduto;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.domain.model.UnidadeMedida;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Component
public class ProdutoMapper {

    public ProdutoEntity toNewEntity(
            String nome,
            ProdutoCreateRequest request,
            NegocioEntity negocio,
            OffsetDateTime agora,
            UUID id,
            TipoProdutoBanco tipoBanco,
            BigDecimal rendimento,
            int tempoProducaoMinutos,
            BigDecimal custoPersistido,
            UnidadeMedida unidadeRendimento
    ) {
        ProdutoEntity e = new ProdutoEntity();
        e.setId(id);
        e.setNegocio(negocio);
        e.setNome(nome);
        e.setTipo(tipoBanco);
        e.setPrecoVenda(request.precoVenda());
        e.setCustoCompra(custoPersistido);
        e.setRendimento(rendimento);
        e.setUnidadeRendimento(unidadeRendimento);
        e.setTempoProducaoMinutos(tempoProducaoMinutos);
        e.setCategoria(request.categoria());
        e.setAtivo(true);
        e.setIncluirCustoFixoPrecificacao(Boolean.TRUE.equals(request.incluirCustoFixoPrecificacao()));
        e.setExcluidoEm(null);
        e.setCriadoEm(agora);
        e.setAtualizadoEm(agora);
        return e;
    }

    public void applyUpdate(
            ProdutoEntity entity,
            String nome,
            ProdutoUpdateRequest request,
            TipoProdutoBanco tipoBanco,
            BigDecimal custoPersistido,
            UnidadeMedida unidadeRendimento
    ) {
        entity.setNome(nome);
        entity.setTipo(tipoBanco);
        entity.setPrecoVenda(request.precoVenda());
        entity.setCustoCompra(custoPersistido);
        entity.setRendimento(request.rendimento());
        entity.setUnidadeRendimento(unidadeRendimento);
        entity.setTempoProducaoMinutos(request.tempoProducaoMinutos());
        entity.setCategoria(request.categoria());
        entity.setAtivo(request.ativo());
        entity.setIncluirCustoFixoPrecificacao(Boolean.TRUE.equals(request.incluirCustoFixoPrecificacao()));
    }

    public ProdutoResponse toResponse(ProdutoEntity entity) {
        return new ProdutoResponse(
                entity.getId(),
                entity.getNome(),
                fromBanco(entity.getTipo()),
                entity.getPrecoVenda(),
                entity.getCustoCompra(),
                null,
                entity.getRendimento(),
                entity.getUnidadeRendimento(),
                entity.getTempoProducaoMinutos(),
                entity.getCategoria(),
                entity.isAtivo(),
                entity.isIncluirCustoFixoPrecificacao(),
                entity.getVersion(),
                entity.getCriadoEm(),
                entity.getAtualizadoEm()
        );
    }

    public static TipoProdutoBanco toBanco(TipoProduto tipoApi, BigDecimal rendimento) {
        if (tipoApi == TipoProduto.REVENDA) {
            return TipoProdutoBanco.REVENDA;
        }
        if (tipoApi == TipoProduto.PREPARO) {
            return TipoProdutoBanco.PREPARO;
        }
        if (rendimento != null && rendimento.compareTo(BigDecimal.ONE) > 0) {
            return TipoProdutoBanco.RECEITA;
        }
        return TipoProdutoBanco.UNITARIO;
    }

    public static TipoProduto fromBanco(TipoProdutoBanco tipoBanco) {
        return switch (tipoBanco) {
            case REVENDA -> TipoProduto.REVENDA;
            case PREPARO -> TipoProduto.PREPARO;
            case RECEITA, UNITARIO -> TipoProduto.PRODUCAO;
        };
    }
}
