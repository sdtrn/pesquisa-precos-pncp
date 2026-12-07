"use client";

import React, { useState, useMemo } from "react";
import {
  X,
  CheckSquare,
  Square,
  Sparkles,
  Search,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Calculator,
  ChevronDown,
  ChevronUp,
  Building2,
  Calendar,
  FileText,
  Tag,
  DollarSign,
  ShieldCheck,
  FileSearch,
  Loader2,
  StopCircle,
  Check,
} from "lucide-react";
import type {
  ItemCandidato,
  EstatisticasPrecos,
  CriterioClassificacao,
  StatusValidacaoCgm,
} from "@/lib/domain/types";
import {
  calcularEstatisticasPrecos,
  identificarOutliersIqr,
  chaveItemUnica,
  formatValorOuTaxa,
} from "@/lib/domain/statistics";
import { formatarDocumentoIdentificacao } from "@/lib/domain/formatters";
import { HelpTooltip } from "@/components/HelpTooltip";

interface Top20SelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidatosTop20: ItemCandidato[];
  itensQuarentena?: ItemCandidato[];
  selectedKeys: Set<string>;
  onChangeSelectedKeys: (next: Set<string>) => void;
  incluirClasseB: boolean;
  onChangeIncluirClasseB: (val: boolean) => void;
  totalClasseBDisponiveis: number;
  criterioClassificacao?: CriterioClassificacao;
  isAuditingPdfs?: boolean;
  auditProgress?: { done: number; total: number; currentArp?: string } | null;
  onAuditarItensPdf?: (itens: ItemCandidato[], forcarReauditoria?: boolean) => Promise<void>;
  onPararAuditoriaPdf?: () => void;
  onValidarManualmenteItem?: (
    item: ItemCandidato,
    dados: {
      valorUnitario: number;
      numeroArpOficial: string;
      paginaPdf?: number;
      justificativa: string;
    }
  ) => void;
}

export function renderBadgeStatusCgm(status?: StatusValidacaoCgm) {
  switch (status) {
    case "verificado_pdf":
      return {
        label: "Verificado no PDF",
        cls: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
      };
    case "corrigido_pdf":
      return {
        label: "Corrigido pelo PDF",
        cls: "bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-500/30",
      };
    case "validado_manual":
      return {
        label: "Validado Manualmente",
        cls: "bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-500/30",
      };
    case "confirmado_api":
      return {
        label: "Confirmado na API",
        cls: "bg-cyan-500/10 text-cyan-800 dark:text-cyan-300 border-cyan-500/25",
      };
    case "quarentena":
      return {
        label: "Quarentena",
        cls: "bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30",
      };
    default:
      return {
        label: "Pendente PDF",
        cls: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25",
      };
  }
}

function formatBRL(val: number): string {
  return val.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function Top20SelectionModal({
  isOpen,
  onClose,
  candidatosTop20,
  itensQuarentena = [],
  selectedKeys,
  onChangeSelectedKeys,
  incluirClasseB,
  onChangeIncluirClasseB,
  totalClasseBDisponiveis,
  criterioClassificacao = "menor_preco",
  isAuditingPdfs = false,
  auditProgress = null,
  onAuditarItensPdf,
  onPararAuditoriaPdf,
  onValidarManualmenteItem,
}: Top20SelectionModalProps) {
  const [abaAtiva, setAbaAtiva] = useState<"ranking" | "quarentena">("ranking");
  const [buscaTexto, setBuscaTexto] = useState("");
  const [filtroUf, setFiltroUf] = useState("TODAS");
  const [filtroEsfera, setFiltroEsfera] = useState("TODAS");
  const [precoMin, setPrecoMin] = useState("");
  const [precoMax, setPrecoMax] = useState("");
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [manualEditKey, setManualEditKey] = useState<string | null>(null);
  const [manualValor, setManualValor] = useState("");
  const [manualArp, setManualArp] = useState("");
  const [manualPagina, setManualPagina] = useState("");
  const [manualJustificativa, setManualJustificativa] = useState("");

  const toggleExpandItem = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const outlierKeys = useMemo(() => {
    return identificarOutliersIqr(candidatosTop20, criterioClassificacao);
  }, [candidatosTop20, criterioClassificacao]);

  const unidadeReferenciaAtiva = useMemo(() => {
    const itemNormalizado = candidatosTop20.find((c) => c.unidade_referencia);
    return itemNormalizado?.unidade_referencia || "R$";
  }, [candidatosTop20]);

  const rotuloColunaValor = useMemo(() => {
    if (criterioClassificacao === "maior_desconto") {
      return "Taxa de Desconto";
    }
    if (unidadeReferenciaAtiva && unidadeReferenciaAtiva !== "R$") {
      return `Valor Unitário (${unidadeReferenciaAtiva})`;
    }
    return "Valor Unitário (R$)";
  }, [criterioClassificacao, unidadeReferenciaAtiva]);

  const ufsDisponiveis = useMemo(() => {
    const set = new Set<string>();
    candidatosTop20.forEach((c) => {
      if (c.uf) set.add(c.uf);
    });
    return Array.from(set).sort();
  }, [candidatosTop20]);

  const candidatosFiltrados = useMemo(() => {
    const q = buscaTexto.trim().toLowerCase();
    const min = precoMin ? Number(precoMin) : null;
    const max = precoMax ? Number(precoMax) : null;

    return candidatosTop20.filter((item) => {
      if (filtroUf !== "TODAS" && item.uf !== filtroUf) return false;
      if (filtroEsfera !== "TODAS" && item.esfera !== filtroEsfera)
        return false;
      if (min !== null && !Number.isNaN(min) && item.valor_unitario < min)
        return false;
      if (max !== null && !Number.isNaN(max) && item.valor_unitario > max)
        return false;
      if (!q) return true;
      const numLimpo = q.replace(/^item\s*/i, "").trim();
      return (
        item.descricao_objeto.toLowerCase().includes(q) ||
        item.orgao_gerenciador_uf.toLowerCase().includes(q) ||
        item.fornecedor.toLowerCase().includes(q) ||
        item.numero_arp_licitacao.toLowerCase().includes(q) ||
        item.numero_item_lote.toLowerCase().includes(q) ||
        `item ${item.numero_item_lote}`.toLowerCase().includes(q) ||
        (numLimpo.length > 0 && item.numero_item_lote.toLowerCase().includes(numLimpo))
      );
    });
  }, [candidatosTop20, buscaTexto, filtroUf, filtroEsfera, precoMin, precoMax]);

  const estatisticasSelecionados: EstatisticasPrecos = useMemo(() => {
    const precos = candidatosTop20
      .filter((c) => selectedKeys.has(chaveItemUnica(c)))
      .map((c) => c.valor_unitario);
    return calcularEstatisticasPrecos(precos, criterioClassificacao);
  }, [candidatosTop20, selectedKeys, criterioClassificacao]);

  if (!isOpen) return null;

  const handleToggleItem = (key: string) => {
    const next = new Set(selectedKeys);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    onChangeSelectedKeys(next);
  };

  const handleSelectAllVisible = () => {
    const next = new Set(selectedKeys);
    candidatosFiltrados.forEach((c) => next.add(chaveItemUnica(c)));
    onChangeSelectedKeys(next);
  };

  const handleDeselectAll = () => {
    onChangeSelectedKeys(new Set());
  };

  const handleSanitizeOutliers = () => {
    const next = new Set<string>();
    candidatosTop20.forEach((c) => {
      const k = chaveItemUnica(c);
      if (!outlierKeys.has(k)) {
        next.add(k);
      }
    });
    onChangeSelectedKeys(next);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/65 backdrop-blur-md">
      <div className="glass-panel-strong rounded-3xl shadow-glass-lg max-w-7xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#071a2f] via-[#0b4a75] to-[#0891b2] text-white flex items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-base sm:text-lg font-bold">
                {criterioClassificacao === "maior_desconto"
                  ? "Seleção Auditável de Todas as Taxas de Desconto Encontradas (Regra R6)"
                  : "Seleção Auditável de Todos os Preços Unitários Encontrados (Regra R6)"}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-400/20 text-cyan-100 border border-cyan-300/30">
                Classificação por Item Homologado
              </span>
            </div>
            <p className="text-xs text-sky-100/85 mt-0.5">
              Selecione as Atas de Registro de Preços que comporão a cesta final da Pesquisa de Preços e o cálculo da Média e Mediana.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            title="Fechar janela de seleção"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs & Live PDF Audit Banner */}
        <div className="px-4 pt-3 bg-slate-900/[0.02] dark:bg-white/[0.02] border-b border-slate-900/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAbaAtiva("ranking")}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors ${
                abaAtiva === "ranking"
                  ? "border-sky-600 text-sky-800 dark:text-sky-200"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              Ranking Principal ({candidatosTop20.length})
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva("quarentena")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors ${
                abaAtiva === "quarentena"
                  ? "border-rose-600 text-rose-700 dark:text-rose-300"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
              <span>Quarentena / Conferência Manual ({itensQuarentena.length})</span>
            </button>
          </div>

          {isAuditingPdfs && auditProgress && (
            <div className="mb-1.5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-[11px] font-semibold text-sky-900 dark:text-sky-200">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-cyan-400" />
              <span>
                Auditando PDFs ({auditProgress.done}/{auditProgress.total})
                {auditProgress.currentArp ? ` • ${auditProgress.currentArp}` : ""}
              </span>
              {onPararAuditoriaPdf && (
                <button
                  type="button"
                  onClick={onPararAuditoriaPdf}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25"
                >
                  <StopCircle className="w-3 h-3" />
                  <span>Parar</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Controls & Filters Toolbar */}
        {abaAtiva === "ranking" && (
        <div className="p-4 bg-slate-900/[0.02] dark:bg-white/[0.02] border-b border-slate-900/[0.08] dark:border-white/[0.08] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incluirClasseB}
                  onChange={(e) => onChangeIncluirClasseB(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 accent-sky-600"
                />
                <span>
                  Incluir itens de revisão manual (<strong>Aderência B</strong>) nos candidatos
                  {totalClasseBDisponiveis > 0 && (
                    <span className="ml-1.5 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25 font-mono text-[11px]">
                      +{totalClasseBDisponiveis} disponível(is)
                    </span>
                  )}
                </span>
              </label>
              <HelpTooltip
                title="Filtro: Incluir Itens de Aderência B"
                summary={
                  criterioClassificacao === "maior_desconto"
                    ? "Define se os itens classificados como 'B' entram na lista de todas as taxas de desconto encontradas:"
                    : "Define se os itens classificados como 'B' entram na lista de todos os preços encontrados:"
                }
                options={[
                  {
                    label: "Desmarcado (Apenas Classe A — Padrão)",
                    description:
                      "Exibe apenas itens que comprovaram explicitamente 100% dos requisitos técnicos no texto do PNCP.",
                  },
                  {
                    label: "Marcado (Classes A + B)",
                    description:
                      "Inclui também itens compatíveis onde alguma especificação secundária não foi detalhada no resumo da API (exigindo conferência visual no PDF da ata).",
                  },
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAllVisible}
                className="btn-ocean-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Marcar todas ({candidatosFiltrados.length})</span>
              </button>

              <button
                type="button"
                onClick={handleDeselectAll}
                className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Desmarcar todas</span>
              </button>

              <button
                type="button"
                onClick={handleSanitizeOutliers}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-300 border border-amber-500/30 transition-colors"
                title="Desmarca automaticamente preços identificados como discrepantes (outliers) pelo critério de Intervalo Interquartil (IQR) ou desvio da mediana (IN SEGES 65/2021)"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Sugerir Saneamento Estatístico (IQR)</span>
              </button>

              {onAuditarItensPdf && (
                <button
                  type="button"
                  disabled={isAuditingPdfs || selectedKeys.size === 0}
                  onClick={() => {
                    const pendentes = candidatosTop20.filter(
                      (c) =>
                        selectedKeys.has(chaveItemUnica(c)) &&
                        c.status_validacao_cgm !== "verificado_pdf" &&
                        c.status_validacao_cgm !== "corrigido_pdf"
                    );
                    const alvo =
                      pendentes.length > 0
                        ? pendentes
                        : candidatosTop20.filter((c) => selectedKeys.has(chaveItemUnica(c)));
                    void onAuditarItensPdf(alvo);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-900 dark:text-emerald-300 border border-emerald-500/30 disabled:opacity-50 transition-colors"
                  title="Executa conferência nos PDFs oficiais das ARPs selecionadas"
                >
                  <FileSearch className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Auditar Selecionados no PDF</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
            <div className="sm:col-span-2 relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={buscaTexto}
                onChange={(e) => setBuscaTexto(e.target.value)}
                placeholder="Filtrar por descrição, órgão, fornecedor ou ARP..."
                className="input-glass w-full pl-8 pr-3 py-1.5 rounded-xl text-xs"
              />
            </div>

            <select
              value={filtroUf}
              onChange={(e) => setFiltroUf(e.target.value)}
              className="input-glass px-2.5 py-1.5 rounded-xl text-xs font-mono"
            >
              <option value="TODAS">
                Todas as UFs ({ufsDisponiveis.length})
              </option>
              {ufsDisponiveis.map((uf) => (
                <option key={uf} value={uf}>
                  UF: {uf}
                </option>
              ))}
            </select>

            <select
              value={filtroEsfera}
              onChange={(e) => setFiltroEsfera(e.target.value)}
              className="input-glass px-2.5 py-1.5 rounded-xl text-xs"
            >
              <option value="TODAS">Todas as Esferas</option>
              <option value="Federal">Federal</option>
              <option value="Estadual">Estadual</option>
              <option value="Distrital">Distrital</option>
              <option value="Municipal">Municipal</option>
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="number"
                step="0.01"
                value={precoMin}
                onChange={(e) => setPrecoMin(e.target.value)}
                placeholder={criterioClassificacao === "maior_desconto" ? "% Mín" : "R$ Mín"}
                className="input-glass w-1/2 px-2 py-1.5 rounded-xl text-xs font-mono"
              />
              <input
                type="number"
                step="0.01"
                value={precoMax}
                onChange={(e) => setPrecoMax(e.target.value)}
                placeholder={criterioClassificacao === "maior_desconto" ? "% Máx" : "R$ Máx"}
                className="input-glass w-1/2 px-2 py-1.5 rounded-xl text-xs font-mono"
              />
            </div>
          </div>
        </div>
        )}

        {/* Table Body */}
        <div className="overflow-y-auto flex-1 p-4">
          {abaAtiva === "quarentena" ? (
            itensQuarentena.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Nenhum item em Quarentena. Todos os registros encontrados passaram na triagem CGM.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-900 dark:text-rose-200">
                  <div>
                    <strong>Quarentena CGM:</strong> Estes itens estão fora do ranking principal e da média porque contêm Lote Global, unidade incompatível (Diária/KM/Hora) ou licitação com múltiplas ARPs sem vínculo comprovado. Audite no PDF ou valide manualmente com página e justificativa para promovê-los.
                  </div>
                  {onAuditarItensPdf && (
                    <button
                      type="button"
                      disabled={isAuditingPdfs}
                      onClick={() => void onAuditarItensPdf(itensQuarentena.slice(0, 20))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:brightness-105 disabled:opacity-50"
                    >
                      <FileSearch className="w-3.5 h-3.5" />
                      <span>Auditar Quarentena no PDF</span>
                    </button>
                  )}
                </div>

                {itensQuarentena.map((item) => {
                  const qKey = chaveItemUnica(item);
                  const isEditing = manualEditKey === qKey;
                  return (
                    <div
                      key={qKey}
                      className="p-4 rounded-2xl border border-rose-500/25 bg-white/80 dark:bg-slate-950/50 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 max-w-3xl">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md font-mono font-bold text-[11px] bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30">
                              Quarentena
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {item.numero_arp_licitacao} • Item {item.numero_item_lote}
                            </span>
                            <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                              API: {formatValorOuTaxa(item.valor_api_pncp ?? item.valor_unitario, criterioClassificacao)} ({item.unidade_fornecimento})
                            </span>
                          </div>
                          <p className="font-medium text-slate-900 dark:text-white">
                            {item.descricao_objeto}
                          </p>
                          <p className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">
                            Motivo: {item.motivo_quarentena || "Requer conferência documental no PDF"}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.orgao_gerenciador_uf} • Fornecedor: {item.fornecedor}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {item.link_ata_pncp && (
                            <a
                              href={item.link_ata_pncp}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-glass inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold"
                            >
                              <span>PNCP</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {onAuditarItensPdf && (
                            <button
                              type="button"
                              disabled={isAuditingPdfs}
                              onClick={() => void onAuditarItensPdf([item], true)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 disabled:opacity-50"
                            >
                              <FileSearch className="w-3.5 h-3.5" />
                              <span>Auditar PDF</span>
                            </button>
                          )}
                          {onValidarManualmenteItem && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setManualEditKey(null);
                                } else {
                                  setManualEditKey(qKey);
                                  setManualValor(String(item.valor_unitario || ""));
                                  setManualArp(item.numero_arp_oficial || item.numero_arp_licitacao);
                                  setManualPagina(String(item.evidencia_pdf?.pagina || ""));
                                  setManualJustificativa("");
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-violet-500/15 text-violet-800 dark:text-violet-300 border border-violet-500/30 hover:bg-violet-500/25"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Validar Manualmente</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditing && onValidarManualmenteItem && (
                        <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <input
                            type="number"
                            step="0.01"
                            value={manualValor}
                            onChange={(e) => setManualValor(e.target.value)}
                            placeholder="Valor unitário (R$)"
                            className="input-glass px-2.5 py-1.5 rounded-xl text-xs font-mono"
                          />
                          <input
                            type="text"
                            value={manualArp}
                            onChange={(e) => setManualArp(e.target.value)}
                            placeholder="Nº oficial ARP (ex: 15/2026)"
                            className="input-glass px-2.5 py-1.5 rounded-xl text-xs font-mono"
                          />
                          <input
                            type="number"
                            value={manualPagina}
                            onChange={(e) => setManualPagina(e.target.value)}
                            placeholder="Pág. PDF (opcional)"
                            className="input-glass px-2.5 py-1.5 rounded-xl text-xs font-mono"
                          />
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={manualJustificativa}
                              onChange={(e) => setManualJustificativa(e.target.value)}
                              placeholder="Justificativa CGM..."
                              className="input-glass flex-1 px-2.5 py-1.5 rounded-xl text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const v = Number(manualValor);
                                if (!Number.isFinite(v) || v <= 0 || !manualJustificativa.trim()) return;
                                onValidarManualmenteItem(item, {
                                  valorUnitario: v,
                                  numeroArpOficial: manualArp.trim() || item.numero_arp_licitacao,
                                  paginaPdf: manualPagina ? Number(manualPagina) : undefined,
                                  justificativa: manualJustificativa.trim(),
                                });
                                setManualEditKey(null);
                              }}
                              className="btn-ocean-primary px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap"
                            >
                              Promover
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : candidatosFiltrados.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nenhum item encontrado com os filtros aplicados.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/75 dark:bg-slate-950/40">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100/95 dark:bg-slate-900/95 text-slate-600 dark:text-slate-300 uppercase text-[11px] border-b border-slate-900/[0.08] dark:border-white/[0.08]">
                    <th className="py-2.5 px-2 text-center w-8" title="Expandir/Recolher Detalhes"></th>
                    <th className="py-2.5 px-3 text-center">Sel.</th>
                    <th className="py-2.5 px-2 text-center">#</th>
                    <th className="py-2.5 px-2 text-center">Ader.</th>
                    <th className="py-2.5 px-3 text-right">
                      {rotuloColunaValor}
                    </th>
                    <th className="py-2.5 px-2 text-center">Unid.</th>
                    <th className="py-2.5 px-2 text-right">Qtd. ARP</th>
                    <th className="py-2.5 px-2 text-center">Item/Lote</th>
                    <th className="py-2.5 px-2 text-center">Adesão</th>
                    <th className="py-2.5 px-3">Descrição do Objeto</th>
                    <th className="py-2.5 px-3">Órgão Gerenciador/UF</th>
                    <th className="py-2.5 px-3">Fornecedor</th>
                    <th className="py-2.5 px-2">ARP / Vigência</th>
                    <th className="py-2.5 px-2 text-center">PNCP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                  {candidatosFiltrados.map((item, idx) => {
                    const key = chaveItemUnica(item);
                    const isChecked = selectedKeys.has(key);
                    const isOutlier = outlierKeys.has(key);
                    const isExpanded = expandedKeys.has(key);

                    return (
                      <React.Fragment key={key}>
                        <tr
                          onClick={() => handleToggleItem(key)}
                          className={`cursor-pointer transition-colors ${
                            isChecked
                              ? "bg-sky-500/[0.08] dark:bg-sky-500/[0.12] hover:bg-sky-500/[0.12]"
                              : "hover:bg-sky-500/[0.04] opacity-75"
                          }`}
                        >
                          <td
                            className="py-2.5 px-2 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => toggleExpandItem(key)}
                              className="p-1 rounded-lg hover:bg-sky-500/15 text-slate-500 transition-colors"
                              title={
                                isExpanded
                                  ? "Recolher detalhes deste item"
                                  : "Expandir todos os detalhes deste item"
                              }
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-sky-700 dark:text-sky-300" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </td>
                          <td
                            className="py-2.5 px-3 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleItem(key)}
                              className="w-4 h-4 rounded border-slate-300 accent-sky-600"
                            />
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-400 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md font-mono font-bold text-[11px] border ${
                                item.aderencia === "A"
                                  ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/25"
                                  : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25"
                              }`}
                              title={item.detalhe_aderencia}
                            >
                              {item.aderencia}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                            <div className="flex flex-col items-end gap-0.5">
                              <div className="flex items-center justify-end gap-1.5">
                                {item.normalizado && (
                                  <span
                                    title={
                                      item.formula_normalizacao
                                        ? `Cálculo normalizado (Lei 14.133/2021):\n${item.formula_normalizacao}\nOriginal: ${item.valor_original !== undefined ? formatBRL(item.valor_original) : "não informado"}`
                                        : `Preço normalizado. Original: ${item.valor_original !== undefined ? formatBRL(item.valor_original) : "não informado"}`
                                    }
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-500/25 cursor-help"
                                  >
                                    <Calculator className="w-3 h-3 shrink-0" />
                                    <span className="hidden sm:inline">Norm.</span>
                                  </span>
                                )}
                                {isOutlier && (
                                  <span
                                    title={
                                      criterioClassificacao === "maior_desconto"
                                        ? "Taxa apontada como potencialmente discrepante (Outlier IQR)"
                                        : "Preço apontado como potencialmente discrepante (Outlier IQR / Mediana)"
                                    }
                                    className="text-amber-500"
                                  >
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                  </span>
                                )}
                                <span>
                                  {formatValorOuTaxa(item.valor_unitario, criterioClassificacao)}
                                </span>
                              </div>
                              {(() => {
                                const b = renderBadgeStatusCgm(item.status_validacao_cgm);
                                return (
                                  <span
                                    className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-sans font-semibold border ${b.cls}`}
                                    title={item.evidencia_pdf?.trecho || b.label}
                                  >
                                    {b.label}
                                    {item.evidencia_pdf?.pagina ? ` (p.${item.evidencia_pdf.pagina})` : ""}
                                  </span>
                                );
                              })()}
                              {item.divergencia_api_pdf && item.valor_api_pncp !== undefined && (
                                <span className="text-[9px] font-sans text-sky-700 dark:text-sky-300">
                                  API: {formatValorOuTaxa(item.valor_api_pncp, criterioClassificacao)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono">
                            {item.normalizado && item.unidade_referencia ? (
                              <span
                                title={`Unidade de referência: ${item.unidade_referencia}${item.unidade_original ? ` (Original na ARP: ${item.unidade_original})` : ""}`}
                                className="text-sky-700 dark:text-sky-300 font-semibold cursor-help"
                              >
                                {item.unidade_referencia.replace("R$/", "")}
                              </span>
                            ) : (
                              item.unidade_fornecimento || "—"
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                            {item.quantitativo_previsto_arp === "não informado" ? (
                              <span className="italic text-slate-400 dark:text-slate-500 text-[10px]">
                                não informado
                              </span>
                            ) : (
                              item.quantitativo_previsto_arp
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            <span
                              className="inline-block px-2 py-0.5 rounded-md font-mono font-semibold text-[11px] bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/20"
                              title={`Item/Lote da ARP: ${item.numero_item_lote}`}
                            >
                              {item.numero_item_lote.toLowerCase().includes("item")
                                ? item.numero_item_lote
                                : `Item ${item.numero_item_lote}`}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md font-mono font-bold text-[11px] border ${
                                item.possibilidade_adesao === "Sim"
                                  ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/25"
                                  : item.possibilidade_adesao === "Não"
                                  ? "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20"
                                  : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25"
                              }`}
                              title={`Possibilidade de Adesão (carona PNCP): ${item.possibilidade_adesao || "Não informado"}`}
                            >
                              {item.possibilidade_adesao || "Não inf."}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 max-w-xs">
                            <div className="font-medium text-slate-900 dark:text-white line-clamp-2">
                              {item.descricao_objeto}
                            </div>
                            {item.aderencia === "B" && (
                              <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5 line-clamp-1">
                                {item.detalhe_aderencia}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 max-w-[200px]">
                            <div className="font-medium text-slate-800 dark:text-slate-200 line-clamp-1">
                              {item.orgao_gerenciador_uf}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {item.esfera} • {item.municipio_nome}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 max-w-[160px] truncate text-slate-600 dark:text-slate-300" title={item.fornecedor || "não informado"}>
                            {item.fornecedor || "—"}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap font-mono text-[11px]">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {item.numero_arp_licitacao}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              Item {item.numero_item_lote} • Vig: {item.data_fim_vigencia || "—"}
                            </div>
                          </td>
                          <td
                            className="py-2.5 px-2 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {item.link_ata_pncp && (
                              <a
                                href={item.link_ata_pncp}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex p-1.5 rounded-lg text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 transition-colors"
                                title="Abrir ARP no Portal PNCP"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </td>
                        </tr>

                        {/* Sublinha Expandida com Cartão Completo de Detalhes */}
                        {isExpanded && (
                          <tr className="bg-sky-500/[0.04] dark:bg-white/[0.02] border-b border-sky-500/20">
                            <td colSpan={14} className="p-4 sm:p-5">
                              <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
                                  <div className="flex items-center gap-2.5">
                                    <span className="p-2 rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                                      <FileText className="w-4 h-4" />
                                    </span>
                                    <div>
                                      <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                                        Detalhamento Completo do Item #{idx + 1}
                                      </h4>
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        ARP: {item.numero_arp_licitacao} •{" "}
                                        {item.numero_item_lote.toLowerCase().includes("item")
                                          ? item.numero_item_lote
                                          : `Item ${item.numero_item_lote}`}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                        item.possibilidade_adesao === "Sim"
                                          ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/25"
                                          : item.possibilidade_adesao === "Não"
                                          ? "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20"
                                          : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25"
                                      }`}
                                    >
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                      <span>
                                        Possibilidade de Adesão (Carona):{" "}
                                        <strong>{item.possibilidade_adesao || "Não informado"}</strong>
                                      </span>
                                    </span>

                                    <span
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                        item.aderencia === "A"
                                          ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/25"
                                          : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25"
                                      }`}
                                    >
                                      <span>Classe {item.aderencia}</span>
                                    </span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                                  {/* Bloco 1 */}
                                  <div className="space-y-1.5 md:col-span-2 lg:col-span-3 bg-white/70 dark:bg-white/[0.04] p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08]">
                                    <span className="font-semibold text-slate-700 dark:text-slate-300 block text-[11px] uppercase tracking-wide">
                                      Descrição Completa do Objeto
                                    </span>
                                    <p className="text-slate-900 dark:text-slate-100 leading-relaxed font-sans">
                                      {item.descricao_objeto}
                                    </p>
                                    {item.especificacao_complementar && (
                                      <div className="pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.08] mt-2">
                                        <span className="font-semibold text-slate-600 dark:text-slate-400 block text-[10px] uppercase">
                                          Especificação Complementar (PNCP)
                                        </span>
                                        <p className="text-slate-700 dark:text-slate-300 text-[11px] italic mt-0.5">
                                          {item.especificacao_complementar}
                                        </p>
                                      </div>
                                    )}
                                    {item.detalhe_aderencia && (
                                      <div className="pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                        <strong>Justificativa Técnica:</strong> {item.detalhe_aderencia}
                                      </div>
                                    )}
                                  </div>

                                  {/* Bloco 2 */}
                                  <div className="space-y-1 bg-white/70 dark:bg-white/[0.04] p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08]">
                                    <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-wide">
                                      <Building2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                      <span>Órgão Gerenciador</span>
                                    </div>
                                    <p className="font-bold text-slate-900 dark:text-white">
                                      {item.orgao_nome || item.orgao_gerenciador_uf}
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                                      CNPJ: {formatarDocumentoIdentificacao(item.cnpj_orgao).numeroFormatado || item.cnpj_orgao}
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-400">
                                      Esfera: <strong>{item.esfera}</strong> • UF: <strong>{item.uf}</strong>
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-400">
                                      Município: {item.municipio_nome} (IBGE: {item.codigo_ibge})
                                    </p>
                                    {item.tipo_orgao && (
                                      <p className="text-slate-500 text-[10px]">
                                        Tipo: {item.tipo_orgao}
                                      </p>
                                    )}
                                  </div>

                                  {/* Bloco 3 */}
                                  <div className="space-y-1 bg-white/70 dark:bg-white/[0.04] p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08]">
                                    <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-wide">
                                      <Tag className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                      <span>Fornecedor Homologado</span>
                                    </div>
                                    <p className="font-bold text-slate-900 dark:text-white">
                                      {item.fornecedor}
                                    </p>
                                    {item.fornecedor_cnpj && (
                                      <p className="text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                                        Doc: {formatarDocumentoIdentificacao(item.fornecedor_cnpj).numeroFormatado}
                                      </p>
                                    )}
                                    <div className="pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.08] mt-1">
                                      <p className="text-slate-600 dark:text-slate-400">
                                        Número Item/Lote: <strong>{item.numero_item_lote}</strong>
                                      </p>
                                      <p className="text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                                        Controle PNCP: {item.id_ata_r6 || "—"}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Bloco 4 */}
                                  <div className="space-y-1 bg-white/70 dark:bg-white/[0.04] p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08]">
                                    <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-wide">
                                      <Calendar className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                      <span>Vigência e Situação</span>
                                    </div>
                                    <p className="text-slate-700 dark:text-slate-300">
                                      Situação: <strong className="text-emerald-700 dark:text-emerald-400">{item.situacao_ata}</strong>
                                    </p>
                                    <p className="text-slate-700 dark:text-slate-300">
                                      Data de Assinatura: <strong>{item.data_assinatura || "Não informada"}</strong>
                                    </p>
                                    <p className="text-slate-700 dark:text-slate-300">
                                      Início da Vigência: <strong>{item.data_inicio_vigencia || "—"}</strong>
                                    </p>
                                    <p className="text-slate-700 dark:text-slate-300">
                                      Fim da Vigência: <strong>{item.data_fim_vigencia || "—"}</strong>
                                    </p>
                                    <p className="text-slate-500 font-mono text-[10px]">
                                      Período: {item.vigencia_ata || "—"}
                                    </p>
                                  </div>

                                  {/* Bloco 5 */}
                                  <div className="space-y-1 bg-white/70 dark:bg-white/[0.04] p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08]">
                                    <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-wide">
                                      <DollarSign className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                      <span>Quantitativos e Precificação</span>
                                    </div>
                                    <p className="text-slate-700 dark:text-slate-300">
                                      Qtd Prevista na ARP: <strong>{item.quantitativo_previsto_arp}</strong>
                                    </p>
                                    <p className="text-slate-700 dark:text-slate-300">
                                      Unidade Fornecimento: <strong>{item.unidade_fornecimento}</strong>
                                    </p>
                                    {item.unidade_referencia && (
                                      <p className="text-sky-700 dark:text-sky-300 font-semibold">
                                        Unidade Referência: {item.unidade_referencia}
                                      </p>
                                    )}
                                    {item.valor_original !== undefined && (
                                      <p className="text-slate-600 dark:text-slate-400">
                                        Valor Original Homologado: <strong>{formatBRL(item.valor_original)}</strong>
                                        {item.unidade_original ? ` / ${item.unidade_original}` : ""}
                                      </p>
                                    )}
                                    <p className="text-slate-900 dark:text-white font-bold text-sm pt-1">
                                      {rotuloColunaValor}: {formatValorOuTaxa(item.valor_unitario, criterioClassificacao)}
                                    </p>
                                  </div>

                                  {/* Bloco 6 */}
                                  <div className="space-y-1.5 md:col-span-2 lg:col-span-2 bg-sky-500/[0.06] dark:bg-sky-500/[0.08] p-3.5 rounded-xl border border-sky-500/20">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5 font-semibold text-sky-900 dark:text-sky-200 text-[11px] uppercase tracking-wide">
                                        <Calculator className="w-3.5 h-3.5" />
                                        <span>Memória de Cálculo e Trilha CGM (API × PDF)</span>
                                      </div>
                                      {onAuditarItensPdf && (
                                        <button
                                          type="button"
                                          disabled={isAuditingPdfs}
                                          onClick={() => void onAuditarItensPdf([item], true)}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 disabled:opacity-50"
                                        >
                                          <FileSearch className="w-3 h-3" />
                                          <span>Reauditar PDF</span>
                                        </button>
                                      )}
                                    </div>
                                    {item.normalizado && item.formula_normalizacao ? (
                                      <div className="space-y-1">
                                        <p className="font-mono text-xs text-sky-950 dark:text-sky-100 bg-white/80 dark:bg-slate-950/60 p-2 rounded-lg border border-sky-500/20">
                                          {item.formula_normalizacao}
                                        </p>
                                      </div>
                                    ) : (
                                      <p className="text-slate-600 dark:text-slate-400 italic">
                                        Item não exigiu normalização matemática de preços; valor homologado na ARP já corresponde à unidade padrão.
                                      </p>
                                    )}
                                    {(item.valor_api_pncp !== undefined || item.evidencia_pdf) && (
                                      <div className="pt-1.5 border-t border-sky-500/15 text-[11px] space-y-0.5 text-slate-700 dark:text-slate-300">
                                        {item.valor_api_pncp !== undefined && (
                                          <p>
                                            Valor Bruto API PNCP: <strong className="font-mono">{formatBRL(item.valor_api_pncp)}</strong>
                                            {item.valor_pdf_arp !== undefined && (
                                              <> • Valor Comprovado PDF: <strong className="font-mono">{formatBRL(item.valor_pdf_arp)}</strong></>
                                            )}
                                          </p>
                                        )}
                                        {item.evidencia_pdf?.trecho && (
                                          <p className="text-[10px] italic text-slate-600 dark:text-slate-400">
                                            Evidência ({item.evidencia_pdf.fonte}{item.evidencia_pdf.pagina ? `, pág. ${item.evidencia_pdf.pagina}` : ""}): “{item.evidencia_pdf.trecho}”
                                          </p>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  {/* Bloco 7 */}
                                  <div className="space-y-2 md:col-span-2 lg:col-span-3 pt-2 border-t border-slate-900/[0.07] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                      {item.link_ata_pncp && (
                                        <a
                                          href={item.link_ata_pncp}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="btn-ocean-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold text-xs"
                                        >
                                          <span>Acessar ARP no Portal PNCP</span>
                                          <ExternalLink className="w-3.5 h-3.5" />
                                        </a>
                                      )}

                                      {item.link_download_arp && item.link_download_arp !== item.link_ata_pncp && (
                                        <a
                                          href={item.link_download_arp}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold text-xs"
                                        >
                                          <span>Documento ARP (Download)</span>
                                          <ExternalLink className="w-3.5 h-3.5" />
                                        </a>
                                      )}

                                      {item.arquivos_arp && item.arquivos_arp.length > 0 && (
                                        <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                                          {item.arquivos_arp.length} arquivo(s) oficial(is) anexado(s)
                                        </span>
                                      )}
                                    </div>

                                    <div className="text-[11px] text-slate-400 font-mono">
                                      Consulta: {item.data_hora_consulta}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Sticky Live Statistical Summary Footer */}
        <div className="px-5 py-4 bg-slate-900/[0.03] dark:bg-white/[0.03] border-t border-slate-900/[0.08] dark:border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase">
                Selecionados
              </span>
              <span className="font-mono font-bold text-sm text-slate-900 dark:text-white tabular-nums">
                {estatisticasSelecionados.quantidade} de {candidatosTop20.length}
              </span>
            </div>

            <div className="h-7 w-px bg-slate-900/10 dark:bg-white/10 hidden sm:block" />

            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase">
                {criterioClassificacao === "maior_desconto" ? "Média dos Descontos" : "Média Unitária"}
              </span>
              <span className="font-mono font-bold text-sm text-sky-700 dark:text-sky-300 tabular-nums">
                {formatValorOuTaxa(estatisticasSelecionados.media, criterioClassificacao)}
              </span>
            </div>

            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase">
                Mediana
              </span>
              <span className="font-mono font-bold text-sm text-teal-700 dark:text-teal-300 tabular-nums">
                {formatValorOuTaxa(estatisticasSelecionados.mediana, criterioClassificacao)}
              </span>
            </div>

            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase">
                Amplitude (Mín – Máx)
              </span>
              <span className="font-mono font-semibold text-xs text-slate-800 dark:text-slate-200 tabular-nums">
                {formatValorOuTaxa(estatisticasSelecionados.menor, criterioClassificacao)} –{" "}
                {formatValorOuTaxa(estatisticasSelecionados.maior, criterioClassificacao)}
              </span>
            </div>

            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase">
                Coef. Variação (CV%)
              </span>
              <span
                className={`font-mono font-bold text-xs px-2.5 py-0.5 rounded-full inline-block border ${
                  estatisticasSelecionados.coeficienteVariacao <= 25
                    ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/25"
                    : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25"
                }`}
              >
                {estatisticasSelecionados.coeficienteVariacao
                  .toFixed(1)
                  .replace(".", ",")}
                %{" "}
                {estatisticasSelecionados.coeficienteVariacao <= 25
                  ? "(Homogênea)"
                  : "(Dispersão Alta)"}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={estatisticasSelecionados.quantidade === 0}
              className="btn-ocean-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                Confirmar Seleção ({estatisticasSelecionados.quantidade}) e Gerar Relatório
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
