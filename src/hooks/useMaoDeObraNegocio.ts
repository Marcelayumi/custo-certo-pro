import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { gerarId } from '@/lib/formatters';
import { atualizarConfiguracaoNegocioSerializado } from '@/lib/custos/atualizarConfiguracaoNegocio';
import {
  loadParticipantesExtras,
  saveParticipantesExtras,
  totalEquipeProducao,
  type ParticipanteProducao,
} from '@/lib/precificacao/participantesProducao';
import { calcularCustoMinutoMaoDeObra } from '@/lib/custos/calcularCustoMinutoMaoDeObra';
import {
  capturarSnapshotAntesMutacao,
  registrarImpactoProLabore,
} from '@/lib/precificacao/registrarImpactoMutacao';
import { useTenantId } from '@/lib/auth/tenantScope';

type UseMaoDeObraNegocioInput = {
  negocioId: string;
  salarioProducao: number;
  diasProducaoMes: number;
  horasProducaoDia: number;
  isConfigLoaded: boolean;
  onImpactoRegistrado?: () => void;
  onSalvoPeloUsuario?: () => void;
};

export function useMaoDeObraNegocio({
  negocioId,
  salarioProducao,
  diasProducaoMes,
  horasProducaoDia,
  isConfigLoaded,
  onImpactoRegistrado,
  onSalvoPeloUsuario,
}: UseMaoDeObraNegocioInput) {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const [participantes, setParticipantes] = useState<ParticipanteProducao[]>([
    { id: 'principal', nome: '', valorMensal: 0 },
  ]);
  const [diasInput, setDiasInput] = useState(22);
  const [horasInput, setHorasInput] = useState(8);
  const participantesInicializado = useRef(false);
  const participantesEmEdicao = useRef(false);
  const onImpactoRef = useRef(onImpactoRegistrado);
  const onSalvoRef = useRef(onSalvoPeloUsuario);

  useEffect(() => {
    onImpactoRef.current = onImpactoRegistrado;
    onSalvoRef.current = onSalvoPeloUsuario;
  }, [onImpactoRegistrado, onSalvoPeloUsuario]);

  useEffect(() => {
    if (!isConfigLoaded || participantesEmEdicao.current) return;
    const extras = loadParticipantesExtras(negocioId);
    const extrasTotal = totalEquipeProducao(extras);
    setParticipantes([
      {
        id: 'principal',
        nome: '',
        valorMensal: Math.max(0, salarioProducao - extrasTotal),
      },
      ...extras,
    ]);
    setDiasInput(diasProducaoMes);
    setHorasInput(horasProducaoDia);
    participantesInicializado.current = true;
  }, [isConfigLoaded, negocioId, salarioProducao, diasProducaoMes, horasProducaoDia]);

  const totalEquipe = useMemo(() => totalEquipeProducao(participantes), [participantes]);
  const totalParticipantes = participantes.length;
  const configurada = totalEquipe > 0 && diasInput > 0 && horasInput > 0;
  const { horasMensais, custoHora, custoMinuto } = useMemo(
    () =>
      calcularCustoMinutoMaoDeObra({
        valorMensalMaoDeObra: totalEquipe,
        diasProducaoMes: diasInput,
        horasProducaoDia: horasInput,
      }),
    [totalEquipe, diasInput, horasInput],
  );

  const atualizarParticipante = useCallback(
    (id: string, patch: Partial<Pick<ParticipanteProducao, 'nome' | 'valorMensal'>>) => {
      participantesEmEdicao.current = true;
      setParticipantes((atual) =>
        atual.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      );
    },
    [],
  );

  const adicionarParticipante = useCallback(() => {
    participantesEmEdicao.current = true;
    setParticipantes((atual) => [
      ...atual,
      { id: gerarId(), nome: '', valorMensal: 0 },
    ]);
  }, []);

  const removerParticipante = useCallback((id: string) => {
    participantesEmEdicao.current = true;
    setParticipantes((atual) => atual.filter((item) => item.id !== id));
  }, []);

  const atualizarDias = useCallback((valor: number) => {
    participantesEmEdicao.current = true;
    setDiasInput(valor);
  }, []);

  const atualizarHoras = useCallback((valor: number) => {
    participantesEmEdicao.current = true;
    setHorasInput(valor);
  }, []);

  useEffect(() => {
    if (!participantesInicializado.current) return;
    const edicaoIniciadaPorUsuario = participantesEmEdicao.current;

    const timer = window.setTimeout(() => {
      const extras = participantes.slice(1);
      saveParticipantesExtras(negocioId, extras);
      const totalPersistido = totalEquipeProducao(participantes);

      if (
        totalPersistido === salarioProducao &&
        diasInput === diasProducaoMes &&
        horasInput === horasProducaoDia
      ) {
        participantesEmEdicao.current = false;
        return;
      }

      if (!tenantId) return;
      const snapshotsAntes = capturarSnapshotAntesMutacao(queryClient, tenantId);
      const salarioAnterior = salarioProducao;

      void atualizarConfiguracaoNegocioSerializado(queryClient, tenantId, {
        salario_producao: totalPersistido,
        dias_producao_mes: diasInput,
        horas_producao_dia: horasInput,
      }).then(() => {
        const mudou =
          totalPersistido !== salarioProducao ||
          diasInput !== diasProducaoMes ||
          horasInput !== horasProducaoDia;
        if (mudou) {
          registrarImpactoProLabore(
            tenantId,
            salarioAnterior,
            totalPersistido,
            snapshotsAntes,
            true,
          );
          onImpactoRef.current?.();
        }
        if (edicaoIniciadaPorUsuario && mudou) {
          onSalvoRef.current?.();
          toast.success('Mão de obra salva com sucesso.');
        }
        participantesEmEdicao.current = false;
      });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [
    participantes,
    totalEquipe,
    diasInput,
    horasInput,
    negocioId,
    tenantId,
    queryClient,
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
  ]);

  return {
    participantes,
    diasInput,
    horasInput,
    totalEquipe,
    totalParticipantes,
    configurada,
    horasMensais,
    custoHora,
    custoMinuto,
    atualizarParticipante,
    adicionarParticipante,
    removerParticipante,
    atualizarDias,
    atualizarHoras,
  };
}
