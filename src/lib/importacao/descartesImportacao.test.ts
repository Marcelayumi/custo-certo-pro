import { describe, expect, it } from 'vitest';
import { CAMPOS_FICHA } from '@/lib/importacao/tipos/fichas';
import { construirPreVisualizacaoFichas } from '@/lib/importacao/validarFichas';
import {
  descarteParaCartaoPendencia,
  descartesVisiveisNaRevisao,
  registrarDescarteImportacao,
  textosDescarteImportacao,
} from '@/lib/importacao/descartesImportacao';

const MAPEAMENTO_COMPLETO = {
  Produto: CAMPOS_FICHA.produto,
  Ingrediente: CAMPOS_FICHA.ingrediente,
  Quantidade: CAMPOS_FICHA.quantidade,
  Unidade: CAMPOS_FICHA.unidade,
};

describe('descartesImportacao — princípio: nenhum descarte silencioso', () => {
  it('ingrediente ausente → linha preservada + descarte com CTA Revisar mapeamento', () => {
    const { linhas, descartes } = construirPreVisualizacaoFichas({
      linhas: [
        { Produto: 'Brownie', Ingrediente: '', Quantidade: '50', Unidade: 'g' },
      ],
      mapeamento: MAPEAMENTO_COMPLETO,
      produtos: [{ id: 'p1', nome: 'Brownie' }],
      insumos: [],
    });

    expect(linhas).toHaveLength(1);
    expect(linhas[0].registro?.nomeProduto).toBe('Brownie');
    expect(linhas[0].status).toBe('campo-faltando');

    const d = descartes.find((x) => x.motivoTecnico === 'ingrediente-nao-identificado');
    expect(d).toBeDefined();
    expect(d!.linhaPreservada).toBe(true);
    expect(d!.mensagemAmigavel).toBe(
      'O ingrediente desta linha não pôde ser identificado.',
    );
    expect(d!.cta).toBe('revisar-mapeamento');
    expect(d!.rotuloCta).toBe('Revisar mapeamento');
  });

  it('produto ausente → descarte produto-nao-identificado + CTA Revisar estrutura', () => {
    const { linhas, descartes } = construirPreVisualizacaoFichas({
      linhas: [
        { Produto: '', Ingrediente: 'Farinha', Quantidade: '100', Unidade: 'g' },
      ],
      mapeamento: MAPEAMENTO_COMPLETO,
      produtos: [],
      insumos: [{ id: 'i1', nome: 'Farinha' }],
      semFallbackNomeProduto: true,
    });

    expect(linhas).toHaveLength(1);
    expect(linhas[0].registro).toBeNull();

    const d = descartes.find((x) => x.motivoTecnico === 'produto-nao-identificado');
    expect(d).toBeDefined();
    expect(d!.mensagemAmigavel).toBe(
      'O produto desta linha não pôde ser determinado.',
    );
    expect(d!.cta).toBe('revisar-estrutura');
    expect(d!.rotuloCta).toBe('Revisar estrutura da planilha');
  });

  it('quantidade ausente → descarte quantidade-ausente + CTA Revisar quantidade', () => {
    const { linhas, descartes } = construirPreVisualizacaoFichas({
      linhas: [
        { Produto: 'Bolo', Ingrediente: 'Farinha', Quantidade: '', Unidade: 'g' },
      ],
      mapeamento: MAPEAMENTO_COMPLETO,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [{ id: 'i1', nome: 'Farinha' }],
    });

    expect(linhas).toHaveLength(1);
    expect(linhas[0].registro?.nomeInsumo).toBe('Farinha');

    const d = descartes.find((x) => x.motivoTecnico === 'quantidade-ausente');
    expect(d).toBeDefined();
    expect(d!.mensagemAmigavel).toBe('A quantidade desta linha não foi encontrada.');
    expect(d!.cta).toBe('revisar-quantidade');
    expect(d!.rotuloCta).toBe('Revisar quantidade');
  });

  it('unidade ausente → descarte unidade-ausente + CTA Revisar unidade', () => {
    const { linhas, descartes } = construirPreVisualizacaoFichas({
      linhas: [
        { Produto: 'Bolo', Ingrediente: 'Farinha', Quantidade: '200', Unidade: '' },
      ],
      mapeamento: MAPEAMENTO_COMPLETO,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [{ id: 'i1', nome: 'Farinha' }],
    });

    expect(linhas).toHaveLength(1);

    const d = descartes.find((x) => x.motivoTecnico === 'unidade-ausente');
    expect(d).toBeDefined();
    expect(d!.mensagemAmigavel).toBe(
      'A unidade utilizada nesta linha não foi identificada.',
    );
    expect(d!.cta).toBe('revisar-unidade');
    expect(d!.rotuloCta).toBe('Revisar unidade');
  });

  it('linha vazia → descarte registrado (não vira pendência de revisão)', () => {
    const { linhas, descartes } = construirPreVisualizacaoFichas({
      linhas: [
        { Produto: '', Ingrediente: '', Quantidade: '', Unidade: '' },
        { Produto: 'Bolo', Ingrediente: 'Açúcar', Quantidade: '50', Unidade: 'g' },
      ],
      mapeamento: MAPEAMENTO_COMPLETO,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [{ id: 'i1', nome: 'Açúcar' }],
    });

    expect(descartes.some((d) => d.motivoTecnico === 'linha-vazia')).toBe(true);
    expect(descartesVisiveisNaRevisao(descartes).every((d) => d.motivoTecnico !== 'linha-vazia')).toBe(
      true,
    );
    expect(linhas.some((l) => l.registro?.nomeInsumo === 'Açúcar')).toBe(true);
  });

  it('linha de agregação/resumo → descarte rastreado', () => {
    const { linhas, descartes } = construirPreVisualizacaoFichas({
      linhas: [
        { Produto: 'Bolo', Ingrediente: 'TOTAL', Quantidade: '100', Unidade: 'g' },
      ],
      mapeamento: MAPEAMENTO_COMPLETO,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [],
    });

    expect(linhas).toHaveLength(0);
    const d = descartes.find((x) => x.motivoTecnico === 'agregacao-resumo');
    expect(d).toBeDefined();
    expect(d!.linhaPreservada).toBe(false);
    expect(d!.mensagemAmigavel).toBeTruthy();
    expect(d!.cta).toBe('revisar-ficha');
  });

  it('conversão do descarte em pendência (cartão UX)', () => {
    const descarte = registrarDescarteImportacao({
      etapa: 'previsualizacao-fichas',
      motivoTecnico: 'ingrediente-nao-identificado',
      numeroLinha: 3,
      nomeProduto: 'Brownie',
      linhaPreservada: true,
    });
    const cartao = descarteParaCartaoPendencia(descarte);

    expect(cartao.id).toBe(descarte.id);
    expect(cartao.nivel).toBe('bloqueio');
    expect(cartao.tipo).toBe('campo');
    expect(cartao.resumo).toBe(descarte.mensagemAmigavel);
    expect(cartao.explicacao).toBe(descarte.explicacao);
    expect(cartao.impacto).toBe(descarte.impacto);
    expect(cartao.ondeResolver.length).toBeGreaterThan(0);
    expect(cartao.contexto.numeroLinha).toBe(3);
  });

  it('mensagens amigáveis e CTAs correspondentes por motivo', () => {
    const casos = [
      {
        motivo: 'ingrediente-nao-identificado' as const,
        mensagem: 'O ingrediente desta linha não pôde ser identificado.',
        cta: 'revisar-mapeamento' as const,
      },
      {
        motivo: 'produto-nao-identificado' as const,
        mensagem: 'O produto desta linha não pôde ser determinado.',
        cta: 'revisar-estrutura' as const,
      },
      {
        motivo: 'quantidade-ausente' as const,
        mensagem: 'A quantidade desta linha não foi encontrada.',
        cta: 'revisar-quantidade' as const,
      },
      {
        motivo: 'unidade-ausente' as const,
        mensagem: 'A unidade utilizada nesta linha não foi identificada.',
        cta: 'revisar-unidade' as const,
      },
    ];

    for (const c of casos) {
      const t = textosDescarteImportacao(c.motivo);
      expect(t.mensagemAmigavel).toBe(c.mensagem);
      expect(t.cta).toBe(c.cta);
      expect(t.explicacao.length).toBeGreaterThan(0);
      expect(t.impacto.length).toBeGreaterThan(0);
      expect(t.orientacao.length).toBeGreaterThan(0);
      expect(t.rotuloCta.length).toBeGreaterThan(0);
    }
  });

  it('nenhuma linha com conteúdo útil some sem registro de descarte', () => {
    const entrada = [
      { Produto: 'A', Ingrediente: '', Quantidade: '1', Unidade: 'g' },
      { Produto: '', Ingrediente: 'Farinha', Quantidade: '1', Unidade: 'g' },
      { Produto: 'B', Ingrediente: 'Açúcar', Quantidade: '', Unidade: 'g' },
      { Produto: 'C', Ingrediente: 'Leite', Quantidade: '100', Unidade: '' },
      { Produto: '', Ingrediente: '', Quantidade: '', Unidade: '' },
      { Produto: 'D', Ingrediente: 'TOTAL', Quantidade: '0', Unidade: 'g' },
    ];

    const { linhas, descartes } = construirPreVisualizacaoFichas({
      linhas: entrada,
      mapeamento: MAPEAMENTO_COMPLETO,
      produtos: [
        { id: 'a', nome: 'A' },
        { id: 'b', nome: 'B' },
        { id: 'c', nome: 'C' },
        { id: 'd', nome: 'D' },
      ],
      insumos: [
        { id: 'f', nome: 'Farinha' },
        { id: 'ac', nome: 'Açúcar' },
        { id: 'l', nome: 'Leite' },
      ],
      semFallbackNomeProduto: true,
    });

    // Toda linha de entrada ou está em linhas ou tem descarte correspondente
    expect(descartes.length).toBeGreaterThanOrEqual(entrada.length - linhas.length);
    expect(descartes.every((d) => Boolean(d.motivoTecnico))).toBe(true);
    expect(descartes.every((d) => Boolean(d.mensagemAmigavel))).toBe(true);
    expect(descartes.every((d) => Boolean(d.etapa))).toBe(true);

    // Linhas preservadas com problema também geram descarte
    const preservadasComPendencia = linhas.filter((l) => l.status !== 'ok');
    for (const _ of preservadasComPendencia) {
      expect(descartes.length).toBeGreaterThan(0);
    }

    const visiveis = descartesVisiveisNaRevisao(descartes);
    expect(visiveis.every((d) => d.motivoTecnico !== 'linha-vazia')).toBe(true);
  });
});
