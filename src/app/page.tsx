"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { HeaderInstitucional } from "@/components/HeaderInstitucional";
import { ScopeSelectorBanner } from "@/components/ScopeSelectorBanner";
import { SearchParametersForm } from "@/components/SearchParametersForm";
import { RequirementsReviewPanel } from "@/components/RequirementsReviewPanel";
import {
  LiveProgressBanner,
  type ProgressoStream,
} from "@/components/LiveProgressBanner";
import { Top20SelectionModal } from "@/components/Top20SelectionModal";
import { AuditAnalyticsDashboard } from "@/components/AuditAnalyticsDashboard";
import { ConsolidatedReportPanel } from "@/components/ConsolidatedReportPanel";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import { usePncpTheme } from "@/components/usePncpTheme";
import {
  AUDIT_RISK_TOP_AUTO,
  AUDIT_TOP_N_AUTO,
  BASE_COMPARACAO_MENSAL,
  ESCOPO_TODOS,
  ESCOPO_POR_REGIAO,
  STATUS_VIGENTES,
  DATA_VIGENCIA,
  CRITERIO_MENOR_PRECO,
  MODO_NORMALIZACAO_AUTO,
  TOP_N_ITENS_JANELA,
} from "@/data/constants";
import type {
  BaseComparacaoPreco,
  CriterioClassificacao,
  ItemCandidato,
  ModoNormalizacaoPreco,
  RequisitoMinimo,
  ParametrosPipeline,
  ResultadoPesquisa,
  RegistroHistoricoPesquisa,
} from "@/lib/domain/types";
import {
  selecionarItensQuarentena,
  selecionarTodosItensOrdenados,
} from "@/lib/domain/selection";
import {
  gerarTermosBusca,
  extrairRequisitosMinimos,
} from "@/lib/domain/parser-requisitos";
import {
  calcularEstatisticasPrecos,
  chaveItemUnica,
} from "@/lib/domain/statistics";
import { hojeRecifeIso } from "@/lib/domain/tz-recife";
import {
  listarHistoricoPesquisas,
  criarRegistroHistorico,
  salvarPesquisaHistorico,
  removerPesquisaHistorico,
  limparTodoHistorico,
  exportarHistoricoJson,
  importarHistoricoJson,
} from "@/lib/storage/history-db";
import {
  AlertTriangle,
  Award,
  Building2,
  History,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

function getDefaultDateRange(): { inicio: string; fim: string } {
  const fim = hojeRecifeIso();
  const [anoStr, mesStr, diaStr] = fim.split("-");
  const inicio = `${Number(anoStr) - 1}-${mesStr}-${diaStr}`;
  return { inicio, fim };
}

export default function HomePage() {
  const { darkMode, toggleDarkMode } = usePncpTheme();

  const [usuarioLogado, setUsuarioLogado] = useState<{
    id: number;
    nome: string;
    email: string;
    perfil: "admin" | "consulta";
  } | null>(null);

  // Scope & Parameters State
  const [escopo, setEscopo] = useState<string>(ESCOPO_TODOS);
  const [regiaoFiltro, setRegiaoFiltro] = useState<string>("Nordeste");
  const [apenasMunicipiosBilionarios, setApenasMunicipiosBilionarios] =
    useState<boolean>(true);
  const [descricaoObjeto, setDescricaoObjeto] = useState<string>("");
  const [criterioClassificacao, setCriterioClassificacao] =
    useState<CriterioClassificacao>(CRITERIO_MENOR_PRECO);
  const [modoNormalizacao, setModoNormalizacao] =
    useState<ModoNormalizacaoPreco>(MODO_NORMALIZACAO_AUTO);
  const [baseComparacao, setBaseComparacao] =
    useState<BaseComparacaoPreco>(BASE_COMPARACAO_MENSAL);
  const [statusArp, setStatusArp] = useState<string>(STATUS_VIGENTES);
  const [tipoData, setTipoData] = useState<string>(DATA_VIGENCIA);
  const [dataInicial, setDataInicial] = useState<string>("");
  const [dataFinal, setDataFinal] = useState<string>("");
  const [salvarNoHistorico, setSalvarNoHistorico] = useState<boolean>(true);

  // Extracted Requirements Studio State
  const [showRequirementsPanel, setShowRequirementsPanel] =
    useState<boolean>(false);
  const [termosBusca, setTermosBusca] = useState<string[]>([]);
  const [requisitos, setRequisitos] = useState<RequisitoMinimo[]>([]);

  // Search Execution & Results State
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [progresso, setProgresso] = useState<ProgressoStream | null>(null);
  const [erroPesquisa, setErroPesquisa] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoPesquisa | null>(null);
  const [incluirClasseB, setIncluirClasseB] = useState<boolean>(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [currentHistoryId, setCurrentHistoryId] = useState<string | undefined>(
    undefined
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [isAuditingPdfs, setIsAuditingPdfs] = useState<boolean>(false);
  const [auditProgress, setAuditProgress] = useState<{
    done: number;
    total: number;
    currentArp?: string;
  } | null>(null);

  // Modals & Drawers
  const [showTop20Modal, setShowTop20Modal] = useState<boolean>(false);
  const [showMunicipiosModal, setShowMunicipiosModal] =
    useState<boolean>(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState<boolean>(false);
  const [historico, setHistorico] = useState<RegistroHistoricoPesquisa[]>([]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const auditAbortRef = useRef<AbortController | null>(null);

  // Initialize dates, load history & verify user session on mount
  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data?.usuario) {
            setUsuarioLogado(data.usuario);
          }
        }
      })
      .catch(() => {});

    const { inicio, fim } = getDefaultDateRange();
    setDataInicial(inicio);
    setDataFinal(fim);

    listarHistoricoPesquisas()
      .then((list) => setHistorico(list))
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // continua para o redirecionamento
    }
    window.location.href = "/login";
  };

  const handleChangeDescricao = (novaDescricao: string) => {
    setDescricaoObjeto(novaDescricao);
    if (!novaDescricao.trim()) {
      setTermosBusca([]);
      setRequisitos([]);
      setShowRequirementsPanel(false);
    } else if (showRequirementsPanel || termosBusca.length > 0) {
      setTermosBusca(gerarTermosBusca(novaDescricao));
      setRequisitos(extrairRequisitosMinimos(novaDescricao));
    }
  };

  const handleAnalyzeRequirements = () => {
    if (!descricaoObjeto.trim()) return;
    setTermosBusca(gerarTermosBusca(descricaoObjeto));
    setRequisitos(extrairRequisitosMinimos(descricaoObjeto));
    setShowRequirementsPanel(true);
  };

  const handleResetSearch = () => {
    abortControllerRef.current?.abort();
    auditAbortRef.current?.abort();
    setIsSearching(false);
    setIsAuditingPdfs(false);
    setAuditProgress(null);
    setProgresso(null);
    setErroPesquisa(null);
    setSavedNotice(null);
    setResultado(null);
    setSelectedKeys(new Set());
    setIncluirClasseB(false);
    setCurrentHistoryId(undefined);
    setShowTop20Modal(false);

    setDescricaoObjeto("");
    setCriterioClassificacao(CRITERIO_MENOR_PRECO);
    setModoNormalizacao(MODO_NORMALIZACAO_AUTO);
    setBaseComparacao(BASE_COMPARACAO_MENSAL);
    setTermosBusca([]);
    setRequisitos([]);
    setShowRequirementsPanel(false);

    setEscopo(ESCOPO_TODOS);
    setRegiaoFiltro("Nordeste");
    setApenasMunicipiosBilionarios(true);
    setStatusArp(STATUS_VIGENTES);
    setTipoData(DATA_VIGENCIA);
    const { inicio, fim } = getDefaultDateRange();
    setDataInicial(inicio);
    setDataFinal(fim);
  };

  const candidatosTop20Ativos = useMemo(() => {
    if (!resultado) return [];
    return selecionarTodosItensOrdenados(
      resultado.itens_candidatos,
      incluirClasseB,
      TOP_N_ITENS_JANELA,
      criterioClassificacao
    );
  }, [resultado, incluirClasseB, criterioClassificacao]);

  const itensQuarentenaAtivos = useMemo(() => {
    if (!resultado) return [];
    return selecionarItensQuarentena(resultado.itens_candidatos, true);
  }, [resultado]);

  const totalClasseBDisponiveis = useMemo(() => {
    if (!resultado) return 0;
    return resultado.itens_candidatos.filter((i) => i.aderencia === "B").length;
  }, [resultado]);

  const handleToggleIncluirClasseB = (val: boolean) => {
    setIncluirClasseB(val);
    if (resultado) {
      const novosItens = selecionarTodosItensOrdenados(
        resultado.itens_candidatos,
        val,
        TOP_N_ITENS_JANELA,
        criterioClassificacao
      );
      setSelectedKeys(new Set(novosItens.map((i) => chaveItemUnica(i))));
    }
  };

  const itensSelecionados = useMemo(() => {
    return candidatosTop20Ativos.filter((item) =>
      selectedKeys.has(chaveItemUnica(item))
    );
  }, [candidatosTop20Ativos, selectedKeys]);

  const indicesSelecionados = useMemo(() => {
    const indices: number[] = [];
    candidatosTop20Ativos.forEach((item, idx) => {
      if (selectedKeys.has(chaveItemUnica(item))) {
        indices.push(idx);
      }
    });
    return indices;
  }, [candidatosTop20Ativos, selectedKeys]);

  const estatisticasSelecionados = useMemo(() => {
    return calcularEstatisticasPrecos(
      itensSelecionados.map((i) => i.valor_unitario),
      criterioClassificacao
    );
  }, [itensSelecionados, criterioClassificacao]);

  const executarAuditoriaPdfLote = async (
    itensAlvo: ItemCandidato[],
    forcarReauditoria = false,
    baseOverride?: BaseComparacaoPreco,
    modoOverride?: ModoNormalizacaoPreco
  ) => {
    if (!itensAlvo || itensAlvo.length === 0) return;
    auditAbortRef.current?.abort();
    const ctrl = new AbortController();
    auditAbortRef.current = ctrl;
    setIsAuditingPdfs(true);
    setAuditProgress({ done: 0, total: itensAlvo.length });

    try {
      const res = await fetch("/api/auditar-arp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: itensAlvo,
          baseComparacao: baseOverride ?? baseComparacao,
          modoNormalizacao: modoOverride ?? modoNormalizacao,
          forcarReauditoria,
        }),
        signal: ctrl.signal,
      });

      if (!res.ok || !res.body) return;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.replace(/^data:\s*/, "");
          if (!jsonStr) continue;
          const msg = JSON.parse(jsonStr);

          if (msg.type === "audit_progress") {
            setAuditProgress({
              done: Number(msg.done || 0),
              total: Number(msg.total || itensAlvo.length),
              currentArp: msg.currentArp,
            });
          } else if (msg.type === "item_audited" && msg.itemAtualizado) {
            const atualizado = msg.itemAtualizado as ItemCandidato;
            const chaveAntiga = String(msg.chaveAntiga || "");
            const chaveNova = chaveItemUnica(atualizado);

            setResultado((prev) => {
              if (!prev) return prev;
              const novaLista = prev.itens_candidatos.map((it) =>
                chaveItemUnica(it) === chaveAntiga ? atualizado : it
              );
              return { ...prev, itens_candidatos: novaLista };
            });

            setSelectedKeys((prev) => {
              const next = new Set(prev);
              if (atualizado.quarentena) {
                next.delete(chaveAntiga);
                next.delete(chaveNova);
              } else if (next.has(chaveAntiga)) {
                next.delete(chaveAntiga);
                next.add(chaveNova);
              }
              return next;
            });
          }
        }
      }
    } catch {
      // Cancelado ou erro transitório não bloqueia a sessão
    } finally {
      setIsAuditingPdfs(false);
    }
  };

  const handlePararAuditoriaPdf = () => {
    auditAbortRef.current?.abort();
    setIsAuditingPdfs(false);
  };

  const handleValidarManualmenteItem = (
    item: ItemCandidato,
    dados: {
      valorUnitario: number;
      numeroArpOficial: string;
      paginaPdf?: number;
      justificativa: string;
    }
  ) => {
    const chaveAntiga = chaveItemUnica(item);
    const atualizado: ItemCandidato = {
      ...item,
      valor_unitario: dados.valorUnitario,
      valor_pdf_arp: dados.valorUnitario,
      numero_arp_oficial: dados.numeroArpOficial,
      numero_arp_licitacao: item.numero_compra_oficial
        ? `ARP nº ${dados.numeroArpOficial.replace(/^ARP\s+n[º°]\s*/i, "")} — ${item.numero_compra_oficial}`
        : `ARP nº ${dados.numeroArpOficial.replace(/^ARP\s+n[º°]\s*/i, "")}`,
      divergencia_api_pdf:
        item.valor_api_pncp !== undefined &&
        Math.abs(dados.valorUnitario - item.valor_api_pncp) > 0.01,
      quarentena: false,
      motivo_quarentena: undefined,
      vinculo_arp_confirmado: true,
      status_validacao_cgm: "validado_manual",
      evidencia_pdf: {
        fonte: "manual",
        pagina: dados.paginaPdf,
        justificativa_manual: dados.justificativa,
        auditor_nome: usuarioLogado?.nome,
        auditado_em: new Date().toISOString(),
      },
    };
    const chaveNova = chaveItemUnica(atualizado);

    setResultado((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        itens_candidatos: prev.itens_candidatos.map((it) =>
          chaveItemUnica(it) === chaveAntiga ? atualizado : it
        ),
      };
    });

    setSelectedKeys((prev) => {
      const next = new Set(prev);
      next.delete(chaveAntiga);
      next.add(chaveNova);
      return next;
    });
  };

  const handleConfirmarConferenciaManualEmLote = (
    keys: string[],
    justificativa: string
  ) => {
    const keySet = new Set(keys);
    setResultado((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        itens_candidatos: prev.itens_candidatos.map((it) => {
          if (!keySet.has(chaveItemUnica(it))) return it;
          if (
            it.status_validacao_cgm === "verificado_pdf" ||
            it.status_validacao_cgm === "corrigido_pdf"
          ) {
            return it;
          }
          return {
            ...it,
            status_validacao_cgm: "validado_manual",
            evidencia_pdf: {
              ...it.evidencia_pdf,
              fonte: "manual",
              justificativa_manual: justificativa,
              auditor_nome: usuarioLogado?.nome,
              auditado_em: new Date().toISOString(),
            },
          };
        }),
      };
    });
  };

  const handleExecuteSearch = async () => {
    if (!descricaoObjeto.trim()) return;
    auditAbortRef.current?.abort();
    setIsAuditingPdfs(false);
    setAuditProgress(null);
    setErroPesquisa(null);
    setSavedNotice(null);
    setIsSearching(true);
    setProgresso({
      msg: "Analisando objeto e iniciando consulta no PNCP...",
      frac: 0.02,
    });

    let termosParaUsar = termosBusca;
    let reqsParaUsar = requisitos;

    if (termosParaUsar.length === 0) {
      termosParaUsar = gerarTermosBusca(descricaoObjeto);
      reqsParaUsar = extrairRequisitosMinimos(descricaoObjeto);
      setTermosBusca(termosParaUsar);
      setRequisitos(reqsParaUsar);
    }

    if (termosParaUsar.length === 0) {
      termosParaUsar = [descricaoObjeto.trim().slice(0, 50)];
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const payload: ParametrosPipeline = {
      descricaoObjeto,
      termosBusca: termosParaUsar,
      requisitos: reqsParaUsar,
      escopoOrgaos: escopo,
      criterioClassificacao,
      modoNormalizacao,
      baseComparacao:
        modoNormalizacao === "desativado" ? "bruto" : baseComparacao,
      regiaoSelecionada: escopo === ESCOPO_POR_REGIAO ? regiaoFiltro : null,
      apenasMunicipiosBilionarios,
      statusAta: statusArp,
      tipoDataPeriodo: tipoData,
      dataInicial,
      dataFinal,
      usarCache: true,
    };

    try {
      const res = await fetch("/api/pesquisar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(
          errBody.error || `Falha HTTP ${res.status} ao consultar o PNCP.`
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let recebeuResultado = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.replace(/^data:\s*/, "");
          if (!jsonStr) continue;
          const msg = JSON.parse(jsonStr);

          if (msg.type === "progress") {
            setProgresso({
              msg: msg.msg,
              frac: msg.frac,
              parcial: msg.parcial,
            });
          } else if (msg.type === "error") {
            throw new Error(msg.error || "Erro durante o processamento PNCP.");
          } else if (msg.type === "result") {
            recebeuResultado = true;
            const finalResult = msg.data as ResultadoPesquisa;
            setResultado(finalResult);
            const critFinal =
              finalResult.criterio_classificacao || criterioClassificacao;
            if (finalResult.criterio_classificacao) {
              setCriterioClassificacao(finalResult.criterio_classificacao);
            }
            if (finalResult.modo_normalizacao_escolhido) {
              setModoNormalizacao(finalResult.modo_normalizacao_escolhido);
            }
            const initialItens = selecionarTodosItensOrdenados(
              finalResult.itens_candidatos,
              incluirClasseB,
              TOP_N_ITENS_JANELA,
              critFinal
            );
            const quarentenaInicial = selecionarItensQuarentena(
              finalResult.itens_candidatos,
              true
            );
            const initialKeys = initialItens.map((i) => chaveItemUnica(i));
            setSelectedKeys(new Set(initialKeys));

            if (initialItens.length > 0 || quarentenaInicial.length > 0) {
              setShowTop20Modal(true);
            }

            // Disparar auditoria automática em PDF em background (não-bloqueante) para os primeiros itens + riscos da Quarentena
            if (critFinal !== "maior_desconto") {
              const pendentesTop = initialItens
                .filter(
                  (it) =>
                    it.status_validacao_cgm !== "verificado_pdf" &&
                    it.status_validacao_cgm !== "corrigido_pdf"
                )
                .slice(0, AUDIT_TOP_N_AUTO);
              const quarentenaPrio = quarentenaInicial
                .filter(
                  (it) =>
                    it.status_validacao_cgm !== "verificado_pdf" &&
                    it.status_validacao_cgm !== "corrigido_pdf"
                )
                .slice(0, AUDIT_RISK_TOP_AUTO);
              const loteAuto = [...pendentesTop, ...quarentenaPrio].slice(0, 25);
              if (loteAuto.length > 0) {
                void executarAuditoriaPdfLote(
                  loteAuto,
                  false,
                  finalResult.base_comparacao_aplicada ?? baseComparacao,
                  finalResult.modo_normalizacao_aplicado ?? modoNormalizacao
                );
              }
            }

            if (salvarNoHistorico) {
              const allIndices = initialItens.map((_, idx) => idx);
              const reg = criarRegistroHistorico(
                finalResult,
                descricaoObjeto,
                initialItens,
                allIndices,
                incluirClasseB
              );
              setCurrentHistoryId(reg.id);
              await salvarPesquisaHistorico(reg);
              const updated = await listarHistoricoPesquisas();
              setHistorico(updated);
              setSavedNotice(
                `Pesquisa salva automaticamente no Histórico com data ${finalResult.momento_consulta}.`
              );
            }
          }
        }
      }

      if (!recebeuResultado) {
        throw new Error(
          "A conexão com o servidor foi encerrada antes da conclusão da pesquisa. Por favor, tente novamente."
        );
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        setErroPesquisa("Pesquisa interrompida pelo usuário.");
      } else {
        setErroPesquisa(
          err instanceof Error
            ? err.message
            : "Erro inesperado ao realizar pesquisa."
        );
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleCancelSearch = () => {
    abortControllerRef.current?.abort();
    auditAbortRef.current?.abort();
    setIsSearching(false);
    setIsAuditingPdfs(false);
  };

  const handleSaveToHistoryManual = async () => {
    if (!resultado) return;
    const reg = criarRegistroHistorico(
      resultado,
      descricaoObjeto,
      itensSelecionados,
      indicesSelecionados,
      incluirClasseB,
      currentHistoryId
    );
    setCurrentHistoryId(reg.id);
    await salvarPesquisaHistorico(reg);
    const updated = await listarHistoricoPesquisas();
    setHistorico(updated);
    setSavedNotice(
      `Pesquisa salva/atualizada no Histórico (${resultado.momento_consulta}) com ${itensSelecionados.length} ARP(s) selecionada(s).`
    );
  };

  const handleRestoreHistoryEntry = (entry: RegistroHistoricoPesquisa) => {
    setDescricaoObjeto(entry.descricaoObjeto);
    setTermosBusca(entry.termosBusca);
    setRequisitos(entry.resultado.requisitos || []);
    const escopoRestaurado =
      entry.escopoOrgaos.startsWith("Critério de validade")
        ? ESCOPO_TODOS
        : entry.escopoOrgaos;
    setEscopo(escopoRestaurado);
    if (entry.regiaoSelecionada) {
      setRegiaoFiltro(entry.regiaoSelecionada);
    }
    if (entry.escopoOrgaos.startsWith("Critério de validade")) {
      setApenasMunicipiosBilionarios(true);
    } else if (entry.apenasMunicipiosBilionarios !== undefined) {
      setApenasMunicipiosBilionarios(entry.apenasMunicipiosBilionarios);
    }
    setStatusArp(entry.statusAta);
    setTipoData(entry.resultado.tipo_data_periodo || DATA_VIGENCIA);
    if (entry.resultado.data_inicial) {
      setDataInicial(entry.resultado.data_inicial);
    }
    if (entry.resultado.data_final) {
      setDataFinal(entry.resultado.data_final);
    }
    const critHist =
      entry.criterioClassificacao ||
      entry.resultado.criterio_classificacao ||
      CRITERIO_MENOR_PRECO;
    setCriterioClassificacao(critHist);
    const modoHist =
      entry.modoNormalizacao ||
      entry.resultado.modo_normalizacao_escolhido ||
      MODO_NORMALIZACAO_AUTO;
    setModoNormalizacao(modoHist);
    setIncluirClasseB(entry.incluirRevisaoB);
    setResultado(entry.resultado);

    const todosOrdenados = selecionarTodosItensOrdenados(
      entry.resultado.itens_candidatos,
      entry.incluirRevisaoB,
      TOP_N_ITENS_JANELA,
      critHist
    );
    const idxSet = new Set(entry.indicesSelecionados);
    const keys = todosOrdenados
      .filter((_, idx) => idxSet.has(idx))
      .map((i) => chaveItemUnica(i));
    setSelectedKeys(new Set(keys));
    setCurrentHistoryId(entry.id);
    setErroPesquisa(null);
    setSavedNotice(
      `Pesquisa de ${entry.dataHoraPesquisa} restaurada do Histórico.`
    );
  };

  const handleDeleteHistoryEntry = async (id: string) => {
    await removerPesquisaHistorico(id);
    const updated = await listarHistoricoPesquisas();
    setHistorico(updated);
  };

  const handleClearAllHistory = async () => {
    await limparTodoHistorico();
    setHistorico([]);
  };

  const handleExportHistoryJson = () => {
    const json = exportarHistoricoJson(historico);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup_historico_pncp_${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportHistoryJson = async (jsonText: string) => {
    try {
      const importados = importarHistoricoJson(jsonText);
      for (const reg of importados) {
        await salvarPesquisaHistorico(reg);
      }
      const updated = await listarHistoricoPesquisas();
      setHistorico(updated);
    } catch {
      alert("Arquivo JSON inválido para importação de histórico.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <HeaderInstitucional
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        historicoCount={historico.length}
        onOpenHistory={() => {
          if (usuarioLogado?.perfil === "admin") {
            setShowHistoryDrawer(true);
          }
        }}
        onOpenMunicipiosModal={() => setShowMunicipiosModal(true)}
        activeRoute="/"
        usuarioLogado={usuarioLogado}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Compact Oceano Hero Banner */}
        <section
          aria-label="Visão Geral da Plataforma"
          className="ocean-enter glass-hero rounded-3xl p-5 sm:p-7 mb-6"
        >
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-sky-400/15 text-sky-100 border border-sky-300/25 backdrop-blur-md">
                  <Scale className="w-3.5 h-3.5 text-cyan-300" />
                  Lei nº 14.133/2021 • IN SEGES/ME nº 65/2021
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-400/15 text-emerald-100 border border-emerald-300/25">
                  <span className="status-dot-pulse" />
                  Auditoria R1–R7 Ativa
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/[0.07] text-slate-200 border border-white/10">
                  <Award className="w-3.5 h-3.5 text-sky-300" />
                  Sérgio Dantas Torres
                </span>
              </div>

              <h1 className="font-heading text-xl sm:text-2xl lg:text-[1.75rem] font-extrabold tracking-tight text-white leading-snug">
                {usuarioLogado?.nome
                  ? `Olá, ${usuarioLogado.nome.split(" ")[0]}. `
                  : ""}
                Cote preços públicos no{" "}
                <span className="bg-gradient-to-r from-sky-300 via-cyan-300 to-teal-300 bg-clip-text text-transparent">
                  PNCP
                </span>{" "}
                com trilha auditável.
              </h1>

              <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed">
                Varredura de Atas de Registro de Preços com validação de esfera, fuso{" "}
                <code className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/10 text-cyan-200">
                  America/Recife
                </code>
                , saneamento estatístico IQR e exportação para Excel (.xlsx), PDF e CSV.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowMunicipiosModal(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-sky-100 bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 backdrop-blur-md transition-all"
              >
                <Building2 className="w-4 h-4 text-cyan-300" />
                <span>177 Municípios (≥ R$ 1 bi)</span>
              </button>

              {usuarioLogado?.perfil === "admin" && (
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/30 backdrop-blur-md transition-all"
                >
                  <History className="w-4 h-4 text-sky-200" />
                  <span>Pesquisas Salvas</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-400/25 text-cyan-100 tabular-nums">
                    {historico.length}
                  </span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 1. Scope Selector Banner */}
        <div className="ocean-enter">
          <ScopeSelectorBanner
            escopo={escopo}
            onChangeEscopo={setEscopo}
            regiaoFiltro={regiaoFiltro}
            onChangeRegiaoFiltro={setRegiaoFiltro}
            apenasMunicipiosBilionarios={apenasMunicipiosBilionarios}
            onChangeApenasMunicipiosBilionarios={setApenasMunicipiosBilionarios}
            showMunicipiosModal={showMunicipiosModal}
            onCloseMunicipiosModal={() => setShowMunicipiosModal(false)}
            onOpenMunicipiosModal={() => setShowMunicipiosModal(true)}
          />
        </div>

        {/* 2. Search Parameters Form */}
        <div className="ocean-enter">
          <SearchParametersForm
            descricaoObjeto={descricaoObjeto}
            onChangeDescricao={handleChangeDescricao}
            criterioClassificacao={criterioClassificacao}
            onChangeCriterioClassificacao={setCriterioClassificacao}
            modoNormalizacao={modoNormalizacao}
            onChangeModoNormalizacao={setModoNormalizacao}
            baseComparacao={baseComparacao}
            onChangeBaseComparacao={setBaseComparacao}
            statusArp={statusArp}
            onChangeStatusArp={setStatusArp}
            tipoData={tipoData}
            onChangeTipoData={setTipoData}
            dataInicial={dataInicial}
            onChangeDataInicial={setDataInicial}
            dataFinal={dataFinal}
            onChangeDataFinal={setDataFinal}
            salvarNoHistorico={salvarNoHistorico}
            onChangeSalvarNoHistorico={setSalvarNoHistorico}
            onAnalyzeRequirements={handleAnalyzeRequirements}
            onExecuteSearch={handleExecuteSearch}
            onResetSearch={handleResetSearch}
            hasActiveData={Boolean(
              resultado ||
                showRequirementsPanel ||
                termosBusca.length > 0 ||
                erroPesquisa
            )}
            isSearching={isSearching}
          />
        </div>

        {/* 3. Requirements & Search Terms Studio */}
        {(showRequirementsPanel || termosBusca.length > 0) && (
          <RequirementsReviewPanel
            termosBusca={termosBusca}
            onChangeTermosBusca={setTermosBusca}
            requisitos={requisitos}
            onChangeRequisitos={setRequisitos}
            onReextractFromText={handleAnalyzeRequirements}
          />
        )}

        {/* 4. Real-Time Streaming Progress */}
        <LiveProgressBanner
          progresso={progresso}
          isSearching={isSearching}
          onCancel={handleCancelSearch}
        />

        {/* Error Alert */}
        {erroPesquisa && (
          <div className="mb-6 p-4 rounded-2xl glass-panel border-rose-500/30 bg-rose-500/10 text-rose-900 dark:text-rose-200 text-xs flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <div className="font-bold">Aviso na Execução da Pesquisa</div>
              <div>{erroPesquisa}</div>
            </div>
          </div>
        )}

        {/* 5. Results Section: Consolidated Report + Analytics & Audit Dashboard */}
        {resultado && (
          <div className="ocean-enter">
            <ConsolidatedReportPanel
              descricaoObjeto={descricaoObjeto}
              resultado={resultado}
              candidatosTop20={candidatosTop20Ativos}
              itensSelecionados={itensSelecionados}
              indicesSelecionados={indicesSelecionados}
              estatisticas={estatisticasSelecionados}
              criterioClassificacao={criterioClassificacao}
              onOpenTop20Modal={() => setShowTop20Modal(true)}
              onSaveToHistoryManual={handleSaveToHistoryManual}
              savedNotice={savedNotice}
              isAuditingPdfs={isAuditingPdfs}
              onAuditarItensPdf={(itens) => executarAuditoriaPdfLote(itens)}
              onConfirmarConferenciaManualEmLote={handleConfirmarConferenciaManualEmLote}
            />

            <AuditAnalyticsDashboard
              resultado={resultado}
              selectedKeys={selectedKeys}
              estatisticasSelecionados={estatisticasSelecionados}
              criterioClassificacao={criterioClassificacao}
            />
          </div>
        )}
      </main>

      {/* All Prices Selection Modal */}
      {resultado && (
        <Top20SelectionModal
          isOpen={showTop20Modal}
          onClose={() => setShowTop20Modal(false)}
          candidatosTop20={candidatosTop20Ativos}
          itensQuarentena={itensQuarentenaAtivos}
          selectedKeys={selectedKeys}
          onChangeSelectedKeys={setSelectedKeys}
          incluirClasseB={incluirClasseB}
          onChangeIncluirClasseB={handleToggleIncluirClasseB}
          totalClasseBDisponiveis={totalClasseBDisponiveis}
          criterioClassificacao={criterioClassificacao}
          isAuditingPdfs={isAuditingPdfs}
          auditProgress={auditProgress}
          onAuditarItensPdf={(itens, forcar) =>
            executarAuditoriaPdfLote(itens, forcar)
          }
          onPararAuditoriaPdf={handlePararAuditoriaPdf}
          onValidarManualmenteItem={handleValidarManualmenteItem}
        />
      )}

      {/* Saved Search History Slide-over Drawer (Apenas Administrador) */}
      {usuarioLogado?.perfil === "admin" && (
        <HistoryDrawer
          isOpen={showHistoryDrawer}
          onClose={() => setShowHistoryDrawer(false)}
          historico={historico}
          onRestoreEntry={handleRestoreHistoryEntry}
          onDeleteEntry={handleDeleteHistoryEntry}
          onClearAll={handleClearAllHistory}
          onExportJson={handleExportHistoryJson}
          onImportJson={handleImportHistoryJson}
        />
      )}

      {/* Institutional Footer & Legal Disclaimers */}
      <footer className="border-t border-slate-900/[0.08] dark:border-white/[0.08] glass-panel-strong pt-8 pb-10 px-4 mt-14">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.08] dark:bg-amber-500/[0.07] p-5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <div className="flex flex-col sm:flex-row items-start gap-3.5">
              <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <div>
                  <h4 className="font-heading font-bold text-slate-900 dark:text-amber-200 text-sm">
                    Declaração de Independência Institucional e Termo de Uso (Disclaimer)
                  </h4>
                  <p className="mt-1 font-semibold text-amber-950 dark:text-amber-300">
                    Ferramenta independente desenvolvida pela iniciativa privada, sem vínculo institucional com o Ministério da Gestão e da Inovação em Serviços Públicos (MGI) ou com o Governo Federal.
                  </p>
                </div>
                <p className="text-slate-600 dark:text-slate-400">
                  Este sistema realiza consultas automatizadas e extração de dados públicos disponibilizados pela API oficial do Portal Nacional de Contratações Públicas (PNCP) estritamente <em>“as is”</em> (no estado em que se encontram). O desenvolvedor não se responsabiliza por eventuais instabilidades técnicas, indisponibilidades da infraestrutura governamental, omissões, dados incompletos ou erros de lançamento contidos nos dados originais fornecidos pelos órgãos licitantes.
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-900 dark:text-slate-200">
                    Atenção ao Usuário e Agente Público:
                  </strong>{" "}
                  É dever e responsabilidade do usuário final conferir e validar o inteiro teor da Ata de Registro de Preços, seus Termos Aditivos e a vigência diretamente na fonte oficial do PNCP antes da instrução processual ou tomada de decisão administrativa (Lei nº 14.133/2021).
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-900/[0.08] dark:border-white/[0.08] text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-700 dark:text-sky-400" />
              <span>
                <strong className="text-slate-800 dark:text-slate-200">
                  Pesquisa de Preços PNCP
                </strong>{" "}
                • Auditoria R1–R7 • Fuso Horário Oficial{" "}
                <code className="font-mono font-semibold text-sky-700 dark:text-sky-300">
                  America/Recife
                </code>
              </span>
            </div>
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
              <Sparkles className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
              <span>Desenvolvido por Sérgio Dantas Torres</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
