package com.custocerto.application.migracao;

import com.custocerto.application.migracao.dto.MigracaoContadoresDto;
import com.custocerto.application.migracao.dto.MigracaoExecutarRequest;
import com.custocerto.application.migracao.dto.MigracaoFaseResultadoDto;
import com.custocerto.application.migracao.dto.MigracaoInconsistenciaDto;
import com.custocerto.application.migracao.dto.MigracaoRelatorioResponse;
import com.custocerto.application.migracao.dto.SupabaseSnapshot;
import com.custocerto.application.migracao.port.SupabaseSnapshotPort;
import com.custocerto.application.service.MvpNegocioResolver;
import com.custocerto.domain.migracao.InconsistenciaSeveridade;
import com.custocerto.domain.migracao.MigracaoModo;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
@Service
public class MigracaoRelatorioService {

    private static final Logger log = LoggerFactory.getLogger(MigracaoRelatorioService.class);

    private final MvpNegocioResolver mvpNegocioResolver;
    private final SupabaseSnapshotPort supabaseSnapshotPort;
    private final MigracaoAuditoriaService migracaoAuditoriaService;
    private final MigracaoDadosService migracaoDadosService;

    public MigracaoRelatorioService(
            MvpNegocioResolver mvpNegocioResolver,
            SupabaseSnapshotPort supabaseSnapshotPort,
            MigracaoAuditoriaService migracaoAuditoriaService,
            MigracaoDadosService migracaoDadosService
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.supabaseSnapshotPort = supabaseSnapshotPort;
        this.migracaoAuditoriaService = migracaoAuditoriaService;
        this.migracaoDadosService = migracaoDadosService;
    }

    @Transactional
    public MigracaoRelatorioResponse processar(MigracaoExecutarRequest request) {
        OffsetDateTime inicio = OffsetDateTime.now();
        long t0 = System.currentTimeMillis();
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();

        if (request.modo() == MigracaoModo.EXECUTE && request.fases().isEmpty()) {
            throw new BusinessException(
                    "MIG_FASES_OBRIGATORIAS",
                    "Modo EXECUTE exige ao menos uma fase em 'fases'.",
                    HttpStatus.BAD_REQUEST
            );
        }

        SupabaseSnapshot snapshot = supabaseSnapshotPort.carregarSnapshot();
        MigracaoAuditoriaService.ResultadoAuditoria auditoria =
                migracaoAuditoriaService.auditar(negocio.getId(), snapshot);

        List<MigracaoInconsistenciaDto> inconsistencias = new ArrayList<>(auditoria.inconsistencias());
        List<MigracaoFaseResultadoDto> fasesResultado = new ArrayList<>();
        List<String> logsResumo = new ArrayList<>();

        MigracaoContadoresDto contadores = auditoria.contadores();
        int planejadoInserir = 0;
        int planejadoIgnorar = 0;
        int planejadoMapear = 0;
        int executadoInserir = 0;
        int executadoIgnorar = 0;

        if (snapshot.supabaseDisponivel() && request.modo() != MigracaoModo.VALIDATE_ONLY) {
            List<MigracaoDadosService.PlanejamentoFase> plano =
                    migracaoDadosService.planejarFases(negocio, snapshot);
            for (MigracaoDadosService.PlanejamentoFase p : plano) {
                planejadoInserir += p.inserir();
                planejadoIgnorar += p.ignorar();
                planejadoMapear += p.mapearExistente();
                logsResumo.add(String.format(
                        "Plano %s: inserir=%d ignorar=%d mapearExistente=%d",
                        p.fase(), p.inserir(), p.ignorar(), p.mapearExistente()
                ));
            }
        }

        if (request.modo() == MigracaoModo.EXECUTE && snapshot.supabaseDisponivel()) {
            Set<com.custocerto.domain.migracao.MigracaoEntidade> fases = EnumSet.copyOf(request.fases());
            fasesResultado = migracaoDadosService.executarFases(negocio, snapshot, fases);
            for (MigracaoFaseResultadoDto f : fasesResultado) {
                executadoInserir += f.inseridos();
                executadoIgnorar += f.ignorados();
                logsResumo.add(String.format(
                        "Executado %s: inseridos=%d ignorados=%d erros=%d",
                        f.fase(), f.inseridos(), f.ignorados(), f.erros()
                ));
            }
            log.info("[migracao] EXECUTE concluido negocio={} fases={} inseridos={}",
                    negocio.getId(), fases, executadoInserir);
        } else if (request.modo() == MigracaoModo.DRY_RUN) {
            logsResumo.add("Modo DRY_RUN — nenhuma escrita em entidades de negocio ou migracao_id_map via execute.");
        } else {
            logsResumo.add("Modo VALIDATE_ONLY — somente auditoria.");
        }

        contadores = mergeContadores(
                contadores,
                planejadoInserir,
                planejadoIgnorar,
                planejadoMapear,
                executadoInserir,
                executadoIgnorar
        );

        int blockers = (int) inconsistencias.stream()
                .filter(i -> i.severidade() == InconsistenciaSeveridade.BLOCKER)
                .count();
        boolean pronto = snapshot.supabaseDisponivel() && blockers == 0;

        long duracao = System.currentTimeMillis() - t0;
        logResumoConsole(request.modo(), negocio.getId(), contadores, blockers, duracao);

        return new MigracaoRelatorioResponse(
                request.modo(),
                negocio.getId(),
                inicio,
                OffsetDateTime.now(),
                duracao,
                snapshot.supabaseDisponivel(),
                snapshot.mensagemOrigem(),
                contadores,
                inconsistencias,
                fasesResultado,
                logsResumo,
                pronto,
                blockers
        );
    }

    private static MigracaoContadoresDto mergeContadores(
            MigracaoContadoresDto base,
            int planejadoInserir,
            int planejadoIgnorar,
            int planejadoMapear,
            int executadoInserir,
            int executadoIgnorar
    ) {
        return new MigracaoContadoresDto(
                base.supabaseIngredientes(),
                base.supabaseProdutos(),
                base.supabaseFichas(),
                base.supabaseItensFicha(),
                base.javaInsumos(),
                base.javaProdutos(),
                base.javaFichas(),
                base.javaItensFicha(),
                base.mapaRegistros(),
                base.inconsistenciasInfo(),
                base.inconsistenciasWarning(),
                base.inconsistenciasBlocker(),
                planejadoInserir,
                planejadoIgnorar,
                planejadoMapear,
                executadoInserir,
                executadoIgnorar
        );
    }

    private void logResumoConsole(
            MigracaoModo modo,
            java.util.UUID negocioId,
            MigracaoContadoresDto c,
            int blockers,
            long duracaoMs
    ) {
        log.info(
                "[migracao] modo={} negocio={} duracaoMs={} | sb: ing={} prod={} fichas={} itens={} | java: ins={} prod={} fichas={} | info={} warn={} blocker={}",
                modo,
                negocioId,
                duracaoMs,
                c.supabaseIngredientes(),
                c.supabaseProdutos(),
                c.supabaseFichas(),
                c.supabaseItensFicha(),
                c.javaInsumos(),
                c.javaProdutos(),
                c.javaFichas(),
                c.inconsistenciasInfo(),
                c.inconsistenciasWarning(),
                blockers
        );
    }
}
