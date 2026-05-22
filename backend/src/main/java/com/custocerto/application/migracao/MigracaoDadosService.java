package com.custocerto.application.migracao;

import com.custocerto.application.migracao.dto.MigracaoFaseResultadoDto;
import com.custocerto.application.migracao.dto.SupabaseFichaTecnicaRow;
import com.custocerto.application.migracao.dto.SupabaseIngredienteRow;
import com.custocerto.application.migracao.dto.SupabaseItemFichaRow;
import com.custocerto.application.migracao.dto.SupabaseProdutoRow;
import com.custocerto.application.migracao.dto.SupabaseSnapshot;
import com.custocerto.application.service.PrecoUnitarioInsumoCalculator;
import com.custocerto.application.service.TechnicalSheetCostCalculator;
import com.custocerto.domain.migracao.MigracaoEntidade;
import com.custocerto.domain.migracao.MigracaoMetodo;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaEntity;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaItemEntity;
import com.custocerto.infrastructure.persistence.entity.InsumoEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.InsumoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Estrutura de migração idempotente (UUID Supabase preservado).
 * Fases só persistem quando invocadas explicitamente via {@link MigracaoRelatorioService}.
 */
@Service
public class MigracaoDadosService {

    private static final Logger log = LoggerFactory.getLogger(MigracaoDadosService.class);

    private final MigracaoSupabaseConverter converter;
    private final MigracaoIdMapService migracaoIdMapService;
    private final PrecoUnitarioInsumoCalculator precoUnitarioInsumoCalculator;
    private final TechnicalSheetCostCalculator technicalSheetCostCalculator;
    private final InsumoJpaRepository insumoJpaRepository;
    private final ProdutoJpaRepository produtoJpaRepository;
    private final FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    private final FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;

    public MigracaoDadosService(
            MigracaoSupabaseConverter converter,
            MigracaoIdMapService migracaoIdMapService,
            PrecoUnitarioInsumoCalculator precoUnitarioInsumoCalculator,
            TechnicalSheetCostCalculator technicalSheetCostCalculator,
            InsumoJpaRepository insumoJpaRepository,
            ProdutoJpaRepository produtoJpaRepository,
            FichaTecnicaJpaRepository fichaTecnicaJpaRepository,
            FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository
    ) {
        this.converter = converter;
        this.migracaoIdMapService = migracaoIdMapService;
        this.precoUnitarioInsumoCalculator = precoUnitarioInsumoCalculator;
        this.technicalSheetCostCalculator = technicalSheetCostCalculator;
        this.insumoJpaRepository = insumoJpaRepository;
        this.produtoJpaRepository = produtoJpaRepository;
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
    }

    public record PlanejamentoFase(
            MigracaoEntidade fase,
            int inserir,
            int ignorar,
            int mapearExistente
    ) {
    }

    @Transactional(readOnly = true)
    public List<PlanejamentoFase> planejarFases(NegocioEntity negocio, SupabaseSnapshot snapshot) {
        UUID negocioId = negocio.getId();
        List<PlanejamentoFase> plano = new ArrayList<>();
        plano.add(planejarInsumos(negocioId, snapshot));
        plano.add(planejarProdutos(negocioId, snapshot));
        plano.add(planejarFichas(negocioId, snapshot));
        plano.add(planejarItens(negocioId, snapshot));
        return plano;
    }

    @Transactional
    public List<MigracaoFaseResultadoDto> executarFases(
            NegocioEntity negocio,
            SupabaseSnapshot snapshot,
            Set<MigracaoEntidade> fases
    ) {
        List<MigracaoFaseResultadoDto> resultados = new ArrayList<>();
        EnumSet<MigracaoEntidade> ordem = EnumSet.of(
                MigracaoEntidade.INGREDIENTE,
                MigracaoEntidade.PRODUTO,
                MigracaoEntidade.FICHA_TECNICA,
                MigracaoEntidade.FICHA_TECNICA_ITEM
        );
        for (MigracaoEntidade entidade : ordem) {
            if (!fases.contains(entidade)) {
                continue;
            }
            resultados.add(switch (entidade) {
                case INGREDIENTE -> executarInsumos(negocio, snapshot);
                case PRODUTO -> executarProdutos(negocio, snapshot);
                case FICHA_TECNICA -> executarFichas(negocio, snapshot);
                case FICHA_TECNICA_ITEM -> executarItens(negocio, snapshot);
            });
        }
        return resultados;
    }

    private PlanejamentoFase planejarInsumos(UUID negocioId, SupabaseSnapshot snapshot) {
        int inserir = 0;
        int ignorar = 0;
        int existente = 0;
        for (SupabaseIngredienteRow row : snapshot.ingredientes()) {
            if (migracaoIdMapService.resolverJavaId(negocioId, MigracaoEntidade.INGREDIENTE, row.id()).isPresent()) {
                ignorar++;
            } else if (insumoJpaRepository.findById(row.id()).filter(i -> i.getExcluidoEm() == null).isPresent()) {
                existente++;
            } else {
                inserir++;
            }
        }
        return new PlanejamentoFase(MigracaoEntidade.INGREDIENTE, inserir, ignorar, existente);
    }

    private PlanejamentoFase planejarProdutos(UUID negocioId, SupabaseSnapshot snapshot) {
        int inserir = 0;
        int ignorar = 0;
        int existente = 0;
        for (SupabaseProdutoRow row : snapshot.produtos()) {
            if (migracaoIdMapService.resolverJavaId(negocioId, MigracaoEntidade.PRODUTO, row.id()).isPresent()) {
                ignorar++;
            } else if (produtoJpaRepository.findById(row.id()).filter(p -> p.getExcluidoEm() == null).isPresent()) {
                existente++;
            } else {
                inserir++;
            }
        }
        return new PlanejamentoFase(MigracaoEntidade.PRODUTO, inserir, ignorar, existente);
    }

    private PlanejamentoFase planejarFichas(UUID negocioId, SupabaseSnapshot snapshot) {
        int inserir = 0;
        int ignorar = 0;
        int existente = 0;
        for (SupabaseFichaTecnicaRow row : snapshot.fichasTecnicas()) {
            if (migracaoIdMapService.resolverJavaId(negocioId, MigracaoEntidade.FICHA_TECNICA, row.id()).isPresent()) {
                ignorar++;
            } else if (fichaTecnicaJpaRepository.existsByProduto_IdAndNegocio_Id(row.produtoId(), negocioId)) {
                existente++;
            } else {
                inserir++;
            }
        }
        return new PlanejamentoFase(MigracaoEntidade.FICHA_TECNICA, inserir, ignorar, existente);
    }

    private PlanejamentoFase planejarItens(UUID negocioId, SupabaseSnapshot snapshot) {
        int inserir = 0;
        int ignorar = 0;
        int existente = 0;
        for (SupabaseItemFichaRow row : snapshot.itensFichaTecnica()) {
            if (migracaoIdMapService.resolverJavaId(negocioId, MigracaoEntidade.FICHA_TECNICA_ITEM, row.id()).isPresent()) {
                ignorar++;
            } else {
                inserir++;
            }
        }
        return new PlanejamentoFase(MigracaoEntidade.FICHA_TECNICA_ITEM, inserir, ignorar, existente);
    }

    private MigracaoFaseResultadoDto executarInsumos(NegocioEntity negocio, SupabaseSnapshot snapshot) {
        List<String> logs = new ArrayList<>();
        int inseridos = 0;
        int ignorados = 0;
        int mapeados = 0;
        int erros = 0;
        OffsetDateTime agora = OffsetDateTime.now();

        for (SupabaseIngredienteRow row : snapshot.ingredientes()) {
            try {
                var existenteMap = migracaoIdMapService.resolverJavaId(
                        negocio.getId(), MigracaoEntidade.INGREDIENTE, row.id());
                if (existenteMap.isPresent()) {
                    ignorados++;
                    continue;
                }
                var opt = insumoJpaRepository.findById(row.id());
                if (opt.isPresent() && opt.get().getExcluidoEm() == null) {
                    migracaoIdMapService.registrar(
                            negocio,
                            MigracaoEntidade.INGREDIENTE,
                            row.id(),
                            row.id(),
                            MigracaoMetodo.JA_EXISTENTE,
                            checksumInsumo(row)
                    );
                    mapeados++;
                    logs.add("Insumo ja existente mapeado: " + row.id());
                    continue;
                }
                InsumoEntity entity = new InsumoEntity();
                entity.setId(row.id());
                entity.setNegocio(negocio);
                entity.setNome(converter.nomeLimpo(row.nome()));
                entity.setTipo(converter.tipoInsumo(row));
                entity.setUnidadeMedida(converter.unidadeMedida(row.unidadeBase()));
                entity.setPrecoLote(row.custoEmbalagem() != null ? row.custoEmbalagem() : BigDecimal.ZERO);
                entity.setQuantidadeLote(row.quantidadeEmbalagem() != null && row.quantidadeEmbalagem().compareTo(BigDecimal.ZERO) > 0
                        ? row.quantidadeEmbalagem()
                        : BigDecimal.ONE);
                entity.setPrecoUnitarioCalculado(precoUnitarioInsumoCalculator.calcular(entity.getPrecoLote(), entity.getQuantidadeLote()));
                entity.setAtivo(true);
                entity.setCriadoEm(agora);
                entity.setAtualizadoEm(agora);
                insumoJpaRepository.save(entity);
                migracaoIdMapService.registrar(
                        negocio,
                        MigracaoEntidade.INGREDIENTE,
                        row.id(),
                        row.id(),
                        MigracaoMetodo.UUID_PRESERVADO,
                        checksumInsumo(row)
                );
                inseridos++;
                logs.add("Insumo inserido UUID preservado: " + row.id());
            } catch (Exception ex) {
                erros++;
                logs.add("Erro insumo " + row.id() + ": " + ex.getMessage());
                log.warn("[migracao] Falha insumo {}", row.id(), ex);
            }
        }
        log.info("[migracao] Fase INGREDIENTE: inseridos={}, mapeados={}, ignorados={}, erros={}",
                inseridos, mapeados, ignorados, erros);
        return new MigracaoFaseResultadoDto(MigracaoEntidade.INGREDIENTE, true, inseridos, ignorados, mapeados, erros, logs);
    }

    private MigracaoFaseResultadoDto executarProdutos(NegocioEntity negocio, SupabaseSnapshot snapshot) {
        List<String> logs = new ArrayList<>();
        int inseridos = 0;
        int ignorados = 0;
        int mapeados = 0;
        int erros = 0;
        OffsetDateTime agora = OffsetDateTime.now();
        Map<UUID, Integer> tempoPorProduto = snapshot.fichasTecnicas().stream()
                .filter(f -> f.tempoProducao() != null && f.tempoProducao() > 0)
                .collect(Collectors.toMap(SupabaseFichaTecnicaRow::produtoId, SupabaseFichaTecnicaRow::tempoProducao, (a, b) -> b));

        for (SupabaseProdutoRow row : snapshot.produtos()) {
            try {
                if (migracaoIdMapService.resolverJavaId(negocio.getId(), MigracaoEntidade.PRODUTO, row.id()).isPresent()) {
                    ignorados++;
                    continue;
                }
                var opt = produtoJpaRepository.findById(row.id());
                if (opt.isPresent() && opt.get().getExcluidoEm() == null) {
                    migracaoIdMapService.registrar(
                            negocio, MigracaoEntidade.PRODUTO, row.id(), row.id(),
                            MigracaoMetodo.JA_EXISTENTE, checksumProduto(row));
                    mapeados++;
                    continue;
                }
                ProdutoEntity entity = new ProdutoEntity();
                entity.setId(row.id());
                entity.setNegocio(negocio);
                entity.setNome(row.nome().trim());
                entity.setTipo(converter.tipoProduto(row));
                entity.setPrecoVenda(row.precoVenda() != null ? row.precoVenda() : BigDecimal.ZERO);
                entity.setRendimento(converter.rendimento(row));
                entity.setTempoProducaoMinutos(converter.tempoProducaoMinutos(row, tempoPorProduto.get(row.id())));
                entity.setCategoria(converter.categoria(row.categoria()));
                if (entity.getTipo() == TipoProdutoBanco.REVENDA) {
                    entity.setCustoCompra(row.custoCompra());
                } else {
                    entity.setCustoCompra(null);
                }
                entity.setAtivo(true);
                entity.setCriadoEm(agora);
                entity.setAtualizadoEm(agora);
                produtoJpaRepository.save(entity);
                migracaoIdMapService.registrar(
                        negocio, MigracaoEntidade.PRODUTO, row.id(), row.id(),
                        MigracaoMetodo.UUID_PRESERVADO, checksumProduto(row));
                inseridos++;
                logs.add("Produto inserido UUID preservado: " + row.id());
            } catch (Exception ex) {
                erros++;
                logs.add("Erro produto " + row.id() + ": " + ex.getMessage());
                log.warn("[migracao] Falha produto {}", row.id(), ex);
            }
        }
        log.info("[migracao] Fase PRODUTO: inseridos={}, mapeados={}, ignorados={}, erros={}",
                inseridos, mapeados, ignorados, erros);
        return new MigracaoFaseResultadoDto(MigracaoEntidade.PRODUTO, true, inseridos, ignorados, mapeados, erros, logs);
    }

    private MigracaoFaseResultadoDto executarFichas(NegocioEntity negocio, SupabaseSnapshot snapshot) {
        List<String> logs = new ArrayList<>();
        int inseridos = 0;
        int ignorados = 0;
        int mapeados = 0;
        int erros = 0;
        OffsetDateTime agora = OffsetDateTime.now();
        Map<UUID, List<SupabaseItemFichaRow>> itensPorFicha = snapshot.itensFichaTecnica().stream()
                .collect(Collectors.groupingBy(SupabaseItemFichaRow::fichaTecnicaId));
        Map<UUID, SupabaseIngredienteRow> ingPorId = snapshot.ingredientes().stream()
                .collect(Collectors.toMap(SupabaseIngredienteRow::id, r -> r));

        for (SupabaseFichaTecnicaRow row : snapshot.fichasTecnicas()) {
            try {
                if (migracaoIdMapService.resolverJavaId(negocio.getId(), MigracaoEntidade.FICHA_TECNICA, row.id()).isPresent()) {
                    ignorados++;
                    continue;
                }
                if (!produtoJpaRepository.existsById(row.produtoId())) {
                    erros++;
                    logs.add("Ficha ignorada — produto Java ausente: " + row.produtoId());
                    continue;
                }
                if (fichaTecnicaJpaRepository.existsByProduto_IdAndNegocio_Id(row.produtoId(), negocio.getId())) {
                    Optional<FichaTecnicaEntity> existente = fichaTecnicaJpaRepository
                            .findByNegocio_IdAndProduto_Id(negocio.getId(), row.produtoId());
                    UUID javaFichaId = existente.map(FichaTecnicaEntity::getId).orElse(row.id());
                    migracaoIdMapService.registrar(
                            negocio, MigracaoEntidade.FICHA_TECNICA, row.id(), javaFichaId,
                            MigracaoMetodo.JA_EXISTENTE, checksumFicha(row));
                    mapeados++;
                    continue;
                }
                List<BigDecimal> linhas = new ArrayList<>();
                for (SupabaseItemFichaRow item : itensPorFicha.getOrDefault(row.id(), List.of())) {
                    SupabaseIngredienteRow ing = ingPorId.get(item.ingredienteId());
                    if (ing == null) {
                        continue;
                    }
                    BigDecimal pu = precoUnitarioInsumoCalculator.calcular(
                            ing.custoEmbalagem() != null ? ing.custoEmbalagem() : BigDecimal.ZERO,
                            ing.quantidadeEmbalagem() != null ? ing.quantidadeEmbalagem() : BigDecimal.ONE
                    );
                    linhas.add(technicalSheetCostCalculator.custoLinha(pu, item.quantidade()));
                }
                BigDecimal custoTotal = linhas.isEmpty()
                        ? (row.custoTotal() != null ? row.custoTotal() : BigDecimal.ZERO)
                        : technicalSheetCostCalculator.custoTotalMateriais(linhas);

                FichaTecnicaEntity ficha = new FichaTecnicaEntity();
                ficha.setId(row.id());
                ficha.setNegocio(negocio);
                ProdutoEntity produto = produtoJpaRepository.findById(row.produtoId()).orElseThrow();
                ficha.setProduto(produto);
                ficha.setRevisaoAtual(1);
                ficha.setCustoTotalMateriais(custoTotal);
                ficha.setCriadoEm(agora);
                ficha.setAtualizadoEm(agora);
                fichaTecnicaJpaRepository.save(ficha);
                migracaoIdMapService.registrar(
                        negocio, MigracaoEntidade.FICHA_TECNICA, row.id(), ficha.getId(),
                        MigracaoMetodo.UUID_PRESERVADO, checksumFicha(row));
                inseridos++;
                logs.add("Ficha inserida: " + row.id() + " produto=" + row.produtoId());
            } catch (Exception ex) {
                erros++;
                logs.add("Erro ficha " + row.id() + ": " + ex.getMessage());
                log.warn("[migracao] Falha ficha {}", row.id(), ex);
            }
        }
        log.info("[migracao] Fase FICHA_TECNICA: inseridos={}, mapeados={}, ignorados={}, erros={}",
                inseridos, mapeados, ignorados, erros);
        return new MigracaoFaseResultadoDto(MigracaoEntidade.FICHA_TECNICA, true, inseridos, ignorados, mapeados, erros, logs);
    }

    private MigracaoFaseResultadoDto executarItens(NegocioEntity negocio, SupabaseSnapshot snapshot) {
        List<String> logs = new ArrayList<>();
        int inseridos = 0;
        int ignorados = 0;
        int mapeados = 0;
        int erros = 0;
        Map<UUID, SupabaseIngredienteRow> ingPorId = snapshot.ingredientes().stream()
                .collect(Collectors.toMap(SupabaseIngredienteRow::id, r -> r));
        Map<UUID, UUID> fichaSupabaseParaJava = migracaoIdMapService
                .mapaSupabaseParaJava(negocio.getId(), MigracaoEntidade.FICHA_TECNICA);

        for (SupabaseItemFichaRow row : snapshot.itensFichaTecnica()) {
            try {
                if (migracaoIdMapService.resolverJavaId(negocio.getId(), MigracaoEntidade.FICHA_TECNICA_ITEM, row.id()).isPresent()) {
                    ignorados++;
                    continue;
                }
                UUID fichaJavaId = fichaSupabaseParaJava.get(row.fichaTecnicaId());
                if (fichaJavaId == null) {
                    fichaJavaId = fichaTecnicaJpaRepository.findById(row.fichaTecnicaId()).map(FichaTecnicaEntity::getId).orElse(null);
                }
                if (fichaJavaId == null) {
                    erros++;
                    logs.add("Item ignorado — ficha Java ausente: " + row.fichaTecnicaId());
                    continue;
                }
                if (!insumoJpaRepository.existsById(row.ingredienteId())) {
                    erros++;
                    logs.add("Item ignorado — insumo Java ausente: " + row.ingredienteId());
                    continue;
                }
                FichaTecnicaEntity ficha = fichaTecnicaJpaRepository.findById(fichaJavaId).orElseThrow();
                if (!fichaTecnicaItemJpaRepository.findAllByFichaTecnica_IdOrderByOrdemAsc(fichaJavaId).isEmpty()) {
                    var dup = fichaTecnicaItemJpaRepository.findAllByFichaTecnica_IdOrderByOrdemAsc(fichaJavaId).stream()
                            .filter(i -> i.getInsumo().getId().equals(row.ingredienteId()))
                            .findFirst();
                    if (dup.isPresent()) {
                        migracaoIdMapService.registrar(
                                negocio, MigracaoEntidade.FICHA_TECNICA_ITEM, row.id(), dup.get().getId(),
                                MigracaoMetodo.JA_EXISTENTE, checksumItem(row));
                        mapeados++;
                        continue;
                    }
                }
                SupabaseIngredienteRow ing = ingPorId.get(row.ingredienteId());
                BigDecimal pu = ing != null
                        ? precoUnitarioInsumoCalculator.calcular(
                        ing.custoEmbalagem() != null ? ing.custoEmbalagem() : BigDecimal.ZERO,
                        ing.quantidadeEmbalagem() != null ? ing.quantidadeEmbalagem() : BigDecimal.ONE)
                        : BigDecimal.ZERO;
                short ordem = (short) fichaTecnicaItemJpaRepository.findAllByFichaTecnica_IdOrderByOrdemAsc(fichaJavaId).size();

                FichaTecnicaItemEntity item = new FichaTecnicaItemEntity();
                item.setId(row.id());
                item.setFichaTecnica(ficha);
                item.setInsumo(insumoJpaRepository.findById(row.ingredienteId()).orElseThrow());
                item.setQuantidade(row.quantidade());
                item.setCustoLinha(technicalSheetCostCalculator.custoLinha(pu, row.quantidade()));
                item.setOrdem(ordem);
                fichaTecnicaItemJpaRepository.save(item);
                migracaoIdMapService.registrar(
                        negocio, MigracaoEntidade.FICHA_TECNICA_ITEM, row.id(), item.getId(),
                        MigracaoMetodo.UUID_PRESERVADO, checksumItem(row));
                inseridos++;
            } catch (Exception ex) {
                erros++;
                logs.add("Erro item " + row.id() + ": " + ex.getMessage());
                log.warn("[migracao] Falha item {}", row.id(), ex);
            }
        }
        log.info("[migracao] Fase FICHA_TECNICA_ITEM: inseridos={}, mapeados={}, ignorados={}, erros={}",
                inseridos, mapeados, ignorados, erros);
        return new MigracaoFaseResultadoDto(MigracaoEntidade.FICHA_TECNICA_ITEM, true, inseridos, ignorados, mapeados, erros, logs);
    }

    private String checksumInsumo(SupabaseIngredienteRow row) {
        return MigracaoChecksumUtil.sha256(
                row.id() + "|" + converter.nomeLimpo(row.nome()) + "|" + row.unidadeBase() + "|" + converter.tipoInsumo(row));
    }

    private String checksumProduto(SupabaseProdutoRow row) {
        return MigracaoChecksumUtil.sha256(row.id() + "|" + row.nome() + "|" + row.tipo());
    }

    private String checksumFicha(SupabaseFichaTecnicaRow row) {
        return MigracaoChecksumUtil.sha256(row.id() + "|" + row.produtoId() + "|" + row.custoTotal());
    }

    private String checksumItem(SupabaseItemFichaRow row) {
        return MigracaoChecksumUtil.sha256(row.id() + "|" + row.fichaTecnicaId() + "|" + row.ingredienteId());
    }
}
