package com.custocerto.application.migracao;

import com.custocerto.application.migracao.dto.MigracaoContadoresDto;
import com.custocerto.application.migracao.dto.MigracaoInconsistenciaDto;
import com.custocerto.application.migracao.dto.SupabaseFichaTecnicaRow;
import com.custocerto.application.migracao.dto.SupabaseIngredienteRow;
import com.custocerto.application.migracao.dto.SupabaseItemFichaRow;
import com.custocerto.application.migracao.dto.SupabaseProdutoRow;
import com.custocerto.application.migracao.dto.SupabaseSnapshot;
import com.custocerto.application.service.PrecoUnitarioInsumoCalculator;
import com.custocerto.application.service.TechnicalSheetCostCalculator;
import com.custocerto.config.MigracaoProperties;
import com.custocerto.domain.migracao.InconsistenciaSeveridade;
import com.custocerto.domain.migracao.MigracaoEntidade;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.infrastructure.persistence.entity.InsumoEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemStatsProjection;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.InsumoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.MigracaoIdMapJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class MigracaoAuditoriaService {

    private final MigracaoProperties properties;
    private final MigracaoSupabaseConverter converter;
    private final PrecoUnitarioInsumoCalculator precoUnitarioInsumoCalculator;
    private final TechnicalSheetCostCalculator technicalSheetCostCalculator;
    private final InsumoJpaRepository insumoJpaRepository;
    private final ProdutoJpaRepository produtoJpaRepository;
    private final FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    private final FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;
    private final MigracaoIdMapJpaRepository migracaoIdMapJpaRepository;

    public MigracaoAuditoriaService(
            MigracaoProperties properties,
            MigracaoSupabaseConverter converter,
            PrecoUnitarioInsumoCalculator precoUnitarioInsumoCalculator,
            TechnicalSheetCostCalculator technicalSheetCostCalculator,
            InsumoJpaRepository insumoJpaRepository,
            ProdutoJpaRepository produtoJpaRepository,
            FichaTecnicaJpaRepository fichaTecnicaJpaRepository,
            FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository,
            MigracaoIdMapJpaRepository migracaoIdMapJpaRepository
    ) {
        this.properties = properties;
        this.converter = converter;
        this.precoUnitarioInsumoCalculator = precoUnitarioInsumoCalculator;
        this.technicalSheetCostCalculator = technicalSheetCostCalculator;
        this.insumoJpaRepository = insumoJpaRepository;
        this.produtoJpaRepository = produtoJpaRepository;
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
        this.migracaoIdMapJpaRepository = migracaoIdMapJpaRepository;
    }

    public record ResultadoAuditoria(
            List<MigracaoInconsistenciaDto> inconsistencias,
            MigracaoContadoresDto contadores
    ) {
    }

    public ResultadoAuditoria auditar(UUID negocioId, SupabaseSnapshot snapshot) {
        List<MigracaoInconsistenciaDto> inconsistencias = new ArrayList<>();

        if (!snapshot.supabaseDisponivel()) {
            inconsistencias.add(MigracaoInconsistenciaDto.of(
                    "SUPABASE_INDISPONIVEL",
                    InconsistenciaSeveridade.BLOCKER,
                    null,
                    snapshot.mensagemOrigem(),
                    null,
                    null,
                    Map.of()
            ));
            return new ResultadoAuditoria(inconsistencias, contadoresVazios(snapshot));
        }

        Map<UUID, SupabaseIngredienteRow> ingPorId = snapshot.ingredientes().stream()
                .collect(Collectors.toMap(SupabaseIngredienteRow::id, Function.identity(), (a, b) -> a));
        Map<UUID, SupabaseProdutoRow> prodPorId = snapshot.produtos().stream()
                .collect(Collectors.toMap(SupabaseProdutoRow::id, Function.identity(), (a, b) -> a));
        Map<UUID, SupabaseFichaTecnicaRow> fichaPorId = snapshot.fichasTecnicas().stream()
                .collect(Collectors.toMap(SupabaseFichaTecnicaRow::id, Function.identity(), (a, b) -> a));

        Set<UUID> javaInsumoIds = insumoJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId)
                .stream().map(InsumoEntity::getId).collect(Collectors.toSet());
        Map<UUID, ProdutoEntity> javaProdutos = produtoJpaRepository
                .findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId).stream()
                .collect(Collectors.toMap(ProdutoEntity::getId, Function.identity()));
        Set<UUID> javaProdutoIds = javaProdutos.keySet();
        Set<UUID> javaFichaProdutoIds = fichaTecnicaJpaRepository.findAllByNegocio_IdWithProdutoOrderByProdutoNomeAsc(negocioId)
                .stream().map(f -> f.getProduto().getId()).collect(Collectors.toSet());

        long javaItens = fichaTecnicaItemJpaRepository.aggregateStatsByNegocio(negocioId).stream()
                .mapToLong(FichaTecnicaItemStatsProjection::getQuantidadeItens)
                .sum();
        int mapaSize = migracaoIdMapJpaRepository.findAllByNegocio_Id(negocioId).size();

        auditarIngredientes(snapshot, ingPorId, javaInsumoIds, inconsistencias);
        auditarProdutos(snapshot, prodPorId, javaProdutoIds, javaProdutos, inconsistencias);
        auditarFichas(snapshot, prodPorId, fichaPorId, javaProdutoIds, javaFichaProdutoIds, inconsistencias);
        auditarItens(snapshot, ingPorId, fichaPorId, inconsistencias);
        auditarCustos(snapshot, ingPorId, prodPorId, inconsistencias);
        auditarDuplicatas(snapshot, inconsistencias);

        int info = (int) inconsistencias.stream().filter(i -> i.severidade() == InconsistenciaSeveridade.INFO).count();
        int warn = (int) inconsistencias.stream().filter(i -> i.severidade() == InconsistenciaSeveridade.WARNING).count();
        int block = (int) inconsistencias.stream().filter(i -> i.severidade() == InconsistenciaSeveridade.BLOCKER).count();

        MigracaoContadoresDto contadores = new MigracaoContadoresDto(
                snapshot.ingredientes().size(),
                snapshot.produtos().size(),
                snapshot.fichasTecnicas().size(),
                snapshot.itensFichaTecnica().size(),
                javaInsumoIds.size(),
                javaProdutoIds.size(),
                javaFichaProdutoIds.size(),
                (int) javaItens,
                mapaSize,
                info,
                warn,
                block,
                0,
                0,
                0,
                0,
                0
        );

        return new ResultadoAuditoria(inconsistencias, contadores);
    }

    private MigracaoContadoresDto contadoresVazios(SupabaseSnapshot snapshot) {
        return new MigracaoContadoresDto(
                snapshot.ingredientes().size(),
                snapshot.produtos().size(),
                snapshot.fichasTecnicas().size(),
                snapshot.itensFichaTecnica().size(),
                0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0
        );
    }

    private void auditarIngredientes(
            SupabaseSnapshot snapshot,
            Map<UUID, SupabaseIngredienteRow> ingPorId,
            Set<UUID> javaInsumoIds,
            List<MigracaoInconsistenciaDto> out
    ) {
        Set<UUID> referenciados = snapshot.itensFichaTecnica().stream()
                .map(SupabaseItemFichaRow::ingredienteId).collect(Collectors.toSet());

        for (SupabaseIngredienteRow ing : snapshot.ingredientes()) {
            boolean embPrefix = converter.isEmbalagemPorNome(ing.nome());
            var tipo = converter.tipoInsumo(ing);
            if (embPrefix && tipo.name().equals("INGREDIENTE")) {
                out.add(MigracaoInconsistenciaDto.of(
                        "EMB_PREFIX_SEM_TIPO_EMBALAGEM",
                        InconsistenciaSeveridade.WARNING,
                        MigracaoEntidade.INGREDIENTE,
                        "Ingrediente com prefixo [EMB] sera migrado como EMBALAGEM",
                        ing.id(),
                        null,
                        Map.of("nome", ing.nome())
                ));
            }
            if (!referenciados.contains(ing.id())) {
                out.add(MigracaoInconsistenciaDto.of(
                        "INGREDIENTE_ORFAO",
                        InconsistenciaSeveridade.INFO,
                        MigracaoEntidade.INGREDIENTE,
                        "Ingrediente sem referencia em itens de ficha",
                        ing.id(),
                        null,
                        Map.of("nome", ing.nome())
                ));
            }
            if (!javaInsumoIds.contains(ing.id())) {
                out.add(MigracaoInconsistenciaDto.of(
                        "INSUMO_JAVA_AUSENTE",
                        InconsistenciaSeveridade.WARNING,
                        MigracaoEntidade.INGREDIENTE,
                        "Ingrediente Supabase ainda nao existe no PostgreSQL com mesmo UUID",
                        ing.id(),
                        null,
                        Map.of("nome", ing.nome())
                ));
            }
        }

        for (UUID javaId : javaInsumoIds) {
            if (!ingPorId.containsKey(javaId)) {
                out.add(MigracaoInconsistenciaDto.of(
                        "INSUMO_JAVA_SEM_SUPABASE",
                        InconsistenciaSeveridade.INFO,
                        MigracaoEntidade.INGREDIENTE,
                        "Insumo existe no Java mas nao no snapshot Supabase (criado apenas na API)",
                        null,
                        javaId,
                        Map.of()
                ));
            }
        }
    }

    private void auditarProdutos(
            SupabaseSnapshot snapshot,
            Map<UUID, SupabaseProdutoRow> prodPorId,
            Set<UUID> javaProdutoIds,
            Map<UUID, ProdutoEntity> javaProdutos,
            List<MigracaoInconsistenciaDto> out
    ) {
        Set<UUID> produtosComFicha = snapshot.fichasTecnicas().stream()
                .map(SupabaseFichaTecnicaRow::produtoId).collect(Collectors.toSet());

        for (SupabaseProdutoRow p : snapshot.produtos()) {
            boolean produzido = p.tipo() != null && !"revenda".equalsIgnoreCase(p.tipo());
            if (produzido && !produtosComFicha.contains(p.id())) {
                out.add(MigracaoInconsistenciaDto.of(
                        "PRODUTO_SEM_FICHA",
                        InconsistenciaSeveridade.INFO,
                        MigracaoEntidade.PRODUTO,
                        "Produto produzido sem ficha tecnica no Supabase",
                        p.id(),
                        null,
                        Map.of("nome", p.nome(), "tipo", p.tipo())
                ));
            }
            if (!javaProdutoIds.contains(p.id())) {
                out.add(MigracaoInconsistenciaDto.of(
                        "PRODUTO_JAVA_AUSENTE",
                        InconsistenciaSeveridade.WARNING,
                        MigracaoEntidade.PRODUTO,
                        "Produto Supabase ainda nao existe no PostgreSQL com mesmo UUID",
                        p.id(),
                        null,
                        Map.of("nome", p.nome())
                ));
            } else {
                ProdutoEntity java = javaProdutos.get(p.id());
                if (java != null) {
                    compararProduto(p, java, out);
                }
            }
        }

        for (UUID javaId : javaProdutoIds) {
            if (!prodPorId.containsKey(javaId)) {
                out.add(MigracaoInconsistenciaDto.of(
                        "PRODUTO_JAVA_SEM_SUPABASE",
                        InconsistenciaSeveridade.WARNING,
                        MigracaoEntidade.PRODUTO,
                        "Produto Java sem equivalente no Supabase — risco de split-brain",
                        null,
                        javaId,
                        Map.of("nome", javaProdutos.get(javaId).getNome())
                ));
            }
        }
    }

    private void compararProduto(SupabaseProdutoRow sb, ProdutoEntity java, List<MigracaoInconsistenciaDto> out) {
        int tempoSb = sb.tempoProducao() != null ? sb.tempoProducao() : 0;
        if (tempoSb != java.getTempoProducaoMinutos()) {
            out.add(MigracaoInconsistenciaDto.of(
                    "TEMPO_PRODUCAO_DIVERGENTE",
                    InconsistenciaSeveridade.WARNING,
                    MigracaoEntidade.PRODUTO,
                    "tempo_producao Supabase difere de tempo_producao_minutos Java",
                    sb.id(),
                    java.getId(),
                    Map.of("supabase", tempoSb, "java", java.getTempoProducaoMinutos())
            ));
        }
        BigDecimal rendSb = converter.rendimento(sb);
        if (rendSb.compareTo(java.getRendimento()) != 0) {
            out.add(MigracaoInconsistenciaDto.of(
                    "RENDIMENTO_DIVERGENTE",
                    InconsistenciaSeveridade.WARNING,
                    MigracaoEntidade.PRODUTO,
                    "Rendimento Supabase difere do Java",
                    sb.id(),
                    java.getId(),
                    Map.of("supabase", rendSb, "java", java.getRendimento())
            ));
        }
    }

    private void auditarFichas(
            SupabaseSnapshot snapshot,
            Map<UUID, SupabaseProdutoRow> prodPorId,
            Map<UUID, SupabaseFichaTecnicaRow> fichaPorId,
            Set<UUID> javaProdutoIds,
            Set<UUID> javaFichaProdutoIds,
            List<MigracaoInconsistenciaDto> out
    ) {
        for (SupabaseFichaTecnicaRow f : snapshot.fichasTecnicas()) {
            if (!prodPorId.containsKey(f.produtoId())) {
                out.add(MigracaoInconsistenciaDto.of(
                        "FICHA_ORFA_PRODUTO",
                        InconsistenciaSeveridade.BLOCKER,
                        MigracaoEntidade.FICHA_TECNICA,
                        "Ficha referencia produto_id inexistente no Supabase",
                        f.id(),
                        f.produtoId(),
                        Map.of()
                ));
            } else if (!javaProdutoIds.contains(f.produtoId())) {
                out.add(MigracaoInconsistenciaDto.of(
                        "FICHA_PRODUTO_JAVA_AUSENTE",
                        InconsistenciaSeveridade.BLOCKER,
                        MigracaoEntidade.FICHA_TECNICA,
                        "Ficha depende de produto ainda nao migrado para Java",
                        f.id(),
                        f.produtoId(),
                        Map.of("produtoNome", prodPorId.get(f.produtoId()).nome())
                ));
            }
            long qtdItens = snapshot.itensFichaTecnica().stream()
                    .filter(i -> f.id().equals(i.fichaTecnicaId())).count();
            if (qtdItens == 0) {
                out.add(MigracaoInconsistenciaDto.of(
                        "FICHA_SEM_ITENS",
                        InconsistenciaSeveridade.BLOCKER,
                        MigracaoEntidade.FICHA_TECNICA,
                        "Ficha sem itens — PUT Java exige composicao",
                        f.id(),
                        f.produtoId(),
                        Map.of()
                ));
            }
            if (!javaFichaProdutoIds.contains(f.produtoId())) {
                out.add(MigracaoInconsistenciaDto.of(
                        "FICHA_JAVA_AUSENTE",
                        InconsistenciaSeveridade.INFO,
                        MigracaoEntidade.FICHA_TECNICA,
                        "Ficha Supabase ainda nao existe no PostgreSQL",
                        f.id(),
                        f.produtoId(),
                        Map.of()
                ));
            }
        }
    }

    private void auditarItens(
            SupabaseSnapshot snapshot,
            Map<UUID, SupabaseIngredienteRow> ingPorId,
            Map<UUID, SupabaseFichaTecnicaRow> fichaPorId,
            List<MigracaoInconsistenciaDto> out
    ) {
        for (SupabaseItemFichaRow item : snapshot.itensFichaTecnica()) {
            if (!fichaPorId.containsKey(item.fichaTecnicaId())) {
                out.add(MigracaoInconsistenciaDto.of(
                        "ITEM_FICHA_ORFA",
                        InconsistenciaSeveridade.BLOCKER,
                        MigracaoEntidade.FICHA_TECNICA_ITEM,
                        "Item referencia ficha_tecnica_id inexistente",
                        item.id(),
                        item.fichaTecnicaId(),
                        Map.of()
                ));
            }
            if (!ingPorId.containsKey(item.ingredienteId())) {
                out.add(MigracaoInconsistenciaDto.of(
                        "ITEM_INGREDIENTE_INVALIDO",
                        InconsistenciaSeveridade.BLOCKER,
                        MigracaoEntidade.FICHA_TECNICA_ITEM,
                        "Item referencia ingrediente_id inexistente",
                        item.id(),
                        item.ingredienteId(),
                        Map.of()
                ));
            }
            if (item.quantidade() == null || item.quantidade().compareTo(BigDecimal.ZERO) <= 0) {
                out.add(MigracaoInconsistenciaDto.of(
                        "ITEM_QUANTIDADE_INVALIDA",
                        InconsistenciaSeveridade.BLOCKER,
                        MigracaoEntidade.FICHA_TECNICA_ITEM,
                        "Quantidade do item deve ser maior que zero",
                        item.id(),
                        null,
                        Map.of("quantidade", item.quantidade())
                ));
            }
        }
    }

    private void auditarCustos(
            SupabaseSnapshot snapshot,
            Map<UUID, SupabaseIngredienteRow> ingPorId,
            Map<UUID, SupabaseProdutoRow> prodPorId,
            List<MigracaoInconsistenciaDto> out
    ) {
        BigDecimal tolAbs = properties.custoToleranciaAbsoluta() != null
                ? properties.custoToleranciaAbsoluta()
                : new BigDecimal("0.05");
        BigDecimal tolPct = properties.custoToleranciaPercentual() != null
                ? properties.custoToleranciaPercentual()
                : new BigDecimal("0.001");

        Map<UUID, List<SupabaseItemFichaRow>> itensPorFicha = snapshot.itensFichaTecnica().stream()
                .collect(Collectors.groupingBy(SupabaseItemFichaRow::fichaTecnicaId));

        for (SupabaseFichaTecnicaRow ficha : snapshot.fichasTecnicas()) {
            List<SupabaseItemFichaRow> itens = itensPorFicha.getOrDefault(ficha.id(), List.of());
            BigDecimal somaItens = itens.stream()
                    .map(SupabaseItemFichaRow::custoTotal)
                    .filter(c -> c != null)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal embCabecalho = ficha.custoEmbalagem() != null ? ficha.custoEmbalagem() : BigDecimal.ZERO;
            BigDecimal totalSb = ficha.custoTotal() != null ? ficha.custoTotal() : BigDecimal.ZERO;
            BigDecimal somaComEmb = somaItens.add(embCabecalho);

            if (somaComEmb.subtract(totalSb).abs().compareTo(tolAbs) > 0
                    && percentDiff(somaComEmb, totalSb).compareTo(tolPct) > 0) {
                out.add(MigracaoInconsistenciaDto.of(
                        "CUSTO_TOTAL_DIVERGENTE_COMPONENTES",
                        InconsistenciaSeveridade.WARNING,
                        MigracaoEntidade.FICHA_TECNICA,
                        "custo_total difere de custo_embalagem + soma(itens) — possivel dupla contagem legado",
                        ficha.id(),
                        ficha.produtoId(),
                        Map.of(
                                "custoTotal", totalSb,
                                "somaItens", somaItens,
                                "custoEmbalagem", embCabecalho,
                                "somaComEmbalagem", somaComEmb
                        )
                ));
            }

            List<BigDecimal> linhasRecalc = new ArrayList<>();
            for (SupabaseItemFichaRow item : itens) {
                SupabaseIngredienteRow ing = ingPorId.get(item.ingredienteId());
                if (ing == null) {
                    continue;
                }
                BigDecimal precoUnit = precoUnitarioInsumoCalculator.calcular(
                        ing.custoEmbalagem() != null ? ing.custoEmbalagem() : BigDecimal.ZERO,
                        ing.quantidadeEmbalagem() != null ? ing.quantidadeEmbalagem() : BigDecimal.ONE
                );
                linhasRecalc.add(technicalSheetCostCalculator.custoLinha(precoUnit, item.quantidade()));
            }
            BigDecimal totalRecalc = technicalSheetCostCalculator.custoTotalMateriais(linhasRecalc);
            if (!linhasRecalc.isEmpty() && diverge(totalRecalc, totalSb, tolAbs, tolPct)) {
                out.add(MigracaoInconsistenciaDto.of(
                        "CUSTO_TOTAL_DIVERGENTE_RECALCULO",
                        InconsistenciaSeveridade.WARNING,
                        MigracaoEntidade.FICHA_TECNICA,
                        "custo_total Supabase difere do recalculo Java (somente itens, sem cabecalho emb)",
                        ficha.id(),
                        ficha.produtoId(),
                        Map.of("custoTotalSupabase", totalSb, "custoRecalculadoItens", totalRecalc)
                ));
            }
        }
    }

    private void auditarDuplicatas(SupabaseSnapshot snapshot, List<MigracaoInconsistenciaDto> out) {
        Map<String, List<SupabaseIngredienteRow>> porChave = new HashMap<>();
        for (SupabaseIngredienteRow ing : snapshot.ingredientes()) {
            String chave = converter.nomeLimpo(ing.nome()).toLowerCase()
                    + "|" + ing.unidadeBase()
                    + "|" + converter.tipoInsumo(ing);
            porChave.computeIfAbsent(chave, k -> new ArrayList<>()).add(ing);
        }
        for (var entry : porChave.entrySet()) {
            if (entry.getValue().size() > 1) {
                out.add(MigracaoInconsistenciaDto.of(
                        "INGREDIENTE_DUPLICADO_CHAVE_NATURAL",
                        InconsistenciaSeveridade.WARNING,
                        MigracaoEntidade.INGREDIENTE,
                        "Possivel duplicata de insumo por nome/unidade/tipo",
                        entry.getValue().getFirst().id(),
                        null,
                        Map.of("quantidade", entry.getValue().size(), "chave", entry.getKey())
                ));
            }
        }
    }

    private static BigDecimal percentDiff(BigDecimal a, BigDecimal b) {
        if (b.compareTo(BigDecimal.ZERO) == 0) {
            return a.abs();
        }
        return a.subtract(b).abs().divide(b, 6, RoundingMode.HALF_UP);
    }

    private static boolean diverge(BigDecimal a, BigDecimal b, BigDecimal tolAbs, BigDecimal tolPct) {
        return a.subtract(b).abs().compareTo(tolAbs) > 0 && percentDiff(a, b).compareTo(tolPct) > 0;
    }
}
