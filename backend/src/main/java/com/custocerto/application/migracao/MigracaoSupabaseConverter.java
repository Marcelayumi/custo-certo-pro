package com.custocerto.application.migracao;

import com.custocerto.application.migracao.dto.SupabaseIngredienteRow;
import com.custocerto.application.migracao.dto.SupabaseProdutoRow;
import com.custocerto.domain.model.CategoriaProduto;
import com.custocerto.domain.model.TipoInsumo;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.domain.model.UnidadeMedida;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Component
public class MigracaoSupabaseConverter {

    private static final String EMB_PREFIX = "[EMB] ";

    public boolean isEmbalagemPorNome(String nome) {
        return nome != null && nome.startsWith(EMB_PREFIX);
    }

    public String nomeLimpo(String nome) {
        if (nome == null) {
            return "";
        }
        return isEmbalagemPorNome(nome) ? nome.substring(EMB_PREFIX.length()).trim() : nome.trim();
    }

    public TipoInsumo tipoInsumo(SupabaseIngredienteRow row) {
        return isEmbalagemPorNome(row.nome()) ? TipoInsumo.EMBALAGEM : TipoInsumo.INGREDIENTE;
    }

    public UnidadeMedida unidadeMedida(String unidadeBase) {
        if (unidadeBase == null) {
            return UnidadeMedida.G;
        }
        return switch (unidadeBase.toLowerCase()) {
            case "ml" -> UnidadeMedida.ML;
            case "unidade" -> UnidadeMedida.UNIDADE;
            case "mm" -> UnidadeMedida.MM;
            default -> UnidadeMedida.G;
        };
    }

    public TipoProdutoBanco tipoProduto(SupabaseProdutoRow row) {
        if (row.tipo() == null) {
            return TipoProdutoBanco.UNITARIO;
        }
        return switch (row.tipo().toLowerCase()) {
            case "revenda" -> TipoProdutoBanco.REVENDA;
            case "receita" -> TipoProdutoBanco.RECEITA;
            default -> TipoProdutoBanco.UNITARIO;
        };
    }

    public CategoriaProduto categoria(String categoria) {
        if (categoria == null) {
            return null;
        }
        return switch (categoria.toLowerCase()) {
            case "doce" -> CategoriaProduto.DOCE;
            case "salgado" -> CategoriaProduto.SALGADO;
            default -> null;
        };
    }

    public BigDecimal rendimento(SupabaseProdutoRow row) {
        int r = row.rendimento() != null ? row.rendimento() : 1;
        return BigDecimal.valueOf(Math.max(1, r));
    }

    public int tempoProducaoMinutos(SupabaseProdutoRow produto, Integer tempoFicha) {
        if (produto.tempoProducao() != null && produto.tempoProducao() > 0) {
            return produto.tempoProducao();
        }
        return tempoFicha != null ? Math.max(0, tempoFicha) : 0;
    }

    public BigDecimal precoUnitarioCalculado(BigDecimal precoLote, BigDecimal quantidadeLote) {
        if (quantidadeLote == null || quantidadeLote.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        return precoLote.divide(quantidadeLote, 6, RoundingMode.HALF_UP);
    }
}
