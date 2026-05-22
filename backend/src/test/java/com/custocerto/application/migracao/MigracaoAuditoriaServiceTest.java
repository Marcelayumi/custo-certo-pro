package com.custocerto.application.migracao;

import com.custocerto.application.migracao.dto.SupabaseFichaTecnicaRow;
import com.custocerto.application.migracao.dto.SupabaseIngredienteRow;
import com.custocerto.application.migracao.dto.SupabaseItemFichaRow;
import com.custocerto.application.migracao.dto.SupabaseProdutoRow;
import com.custocerto.application.migracao.dto.SupabaseSnapshot;
import com.custocerto.application.service.PrecoUnitarioInsumoCalculator;
import com.custocerto.application.service.TechnicalSheetCostCalculator;
import com.custocerto.config.MigracaoProperties;
import com.custocerto.domain.migracao.InconsistenciaSeveridade;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.InsumoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.MigracaoIdMapJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MigracaoAuditoriaServiceTest {

    @Mock
    private InsumoJpaRepository insumoJpaRepository;
    @Mock
    private ProdutoJpaRepository produtoJpaRepository;
    @Mock
    private FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    @Mock
    private FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;
    @Mock
    private MigracaoIdMapJpaRepository migracaoIdMapJpaRepository;

    private MigracaoAuditoriaService service;

    private final MigracaoSupabaseConverter converter = new MigracaoSupabaseConverter();
    private final PrecoUnitarioInsumoCalculator precoCalc = new PrecoUnitarioInsumoCalculator();
    private final TechnicalSheetCostCalculator sheetCalc = new TechnicalSheetCostCalculator();

    @BeforeEach
    void setUp() {
        service = new MigracaoAuditoriaService(
                new MigracaoProperties(true, "http://x", "k", null, new BigDecimal("0.05"), new BigDecimal("0.001")),
                converter,
                precoCalc,
                sheetCalc,
                insumoJpaRepository,
                produtoJpaRepository,
                fichaTecnicaJpaRepository,
                fichaTecnicaItemJpaRepository,
                migracaoIdMapJpaRepository
        );
    }

    @Test
    void auditar_detectaItemComIngredienteInvalido() {
        UUID negocioId = UUID.randomUUID();
        UUID fichaId = UUID.randomUUID();
        UUID produtoId = UUID.randomUUID();
        UUID ingId = UUID.randomUUID();
        UUID itemId = UUID.randomUUID();
        UUID ingInexistente = UUID.randomUUID();

        when(insumoJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId)).thenReturn(List.of());
        when(produtoJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId)).thenReturn(List.of());
        when(fichaTecnicaJpaRepository.findAllByNegocio_IdWithProdutoOrderByProdutoNomeAsc(negocioId)).thenReturn(List.of());
        when(fichaTecnicaItemJpaRepository.aggregateStatsByNegocio(negocioId)).thenReturn(List.of());
        when(migracaoIdMapJpaRepository.findAllByNegocio_Id(negocioId)).thenReturn(List.of());

        SupabaseSnapshot snapshot = new SupabaseSnapshot(
                List.of(new SupabaseIngredienteRow(ingId, "Farinha", "g", BigDecimal.TEN, BigDecimal.ONE, BigDecimal.TEN, null)),
                List.of(new SupabaseProdutoRow(produtoId, "Bolo", "receita", BigDecimal.valueOf(20), null, 1, 0, null, null)),
                List.of(new SupabaseFichaTecnicaRow(fichaId, produtoId, BigDecimal.ZERO, BigDecimal.TEN, 0, null)),
                List.of(new SupabaseItemFichaRow(itemId, fichaId, ingInexistente, BigDecimal.ONE, BigDecimal.ONE, null)),
                true,
                "test"
        );

        var resultado = service.auditar(negocioId, snapshot);

        assertThat(resultado.inconsistencias())
                .anyMatch(i -> "ITEM_INGREDIENTE_INVALIDO".equals(i.codigo())
                        && i.severidade() == InconsistenciaSeveridade.BLOCKER);
    }
}
