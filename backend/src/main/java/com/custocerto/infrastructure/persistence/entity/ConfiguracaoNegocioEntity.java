package com.custocerto.infrastructure.persistence.entity;

import com.custocerto.domain.model.TipoLocalNegocio;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "configuracao_negocio")
@Getter
@Setter
@NoArgsConstructor
public class ConfiguracaoNegocioEntity {

    @Id
    @Column(name = "negocio_id")
    private UUID negocioId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "negocio_id")
    private NegocioEntity negocio;

    @Column(name = "salario_producao", nullable = false, precision = 14, scale = 4)
    private BigDecimal salarioProducao = BigDecimal.ZERO;

    /** Retirada mensal dos proprietários — não entra no custo/hora de produção. */
    @Column(name = "pro_labore", nullable = false, precision = 14, scale = 4)
    private BigDecimal proLabore = BigDecimal.ZERO;

    @Column(name = "dias_producao_mes", nullable = false)
    private short diasProducaoMes = 22;

    @Column(name = "horas_producao_dia", nullable = false, precision = 5, scale = 2)
    private BigDecimal horasProducaoDia = BigDecimal.valueOf(8);

    @Column(name = "custo_hora_trabalho", nullable = false, precision = 14, scale = 4)
    private BigDecimal custoHoraTrabalho = BigDecimal.ZERO;

    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "tipo_local", nullable = false)
    private TipoLocalNegocio tipoLocal = TipoLocalNegocio.CASA;

    @Column(name = "dias_funcionamento_mes", nullable = false)
    private short diasFuncionamentoMes = 26;

    @Column(name = "meta_faturamento_mensal", nullable = false, precision = 14, scale = 4)
    private BigDecimal metaFaturamentoMensal = BigDecimal.ZERO;

    @Column(name = "volume_vendas_mensal_estimado", nullable = false)
    private int volumeVendasMensalEstimado = 100;

    @Column(name = "fator_popular", precision = 6, scale = 3)
    private BigDecimal fatorPopular;

    @Column(name = "fator_medio", precision = 6, scale = 3)
    private BigDecimal fatorMedio;

    @Column(name = "fator_premium", precision = 6, scale = 3)
    private BigDecimal fatorPremium;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
