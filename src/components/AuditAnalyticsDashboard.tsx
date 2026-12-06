"use client";

import React, { useState, useMemo } from "react";
import {
  FileCheck2,
  Filter,
  CheckCircle2,
  XCircle,
  BarChart3,
  ScatterChart as ScatterIcon,
  Table2,
  AlertOctagon,
  Search,
  ExternalLink,
  Calculator,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import type {
  ResultadoPesquisa,
  EstatisticasPrecos,
  CriterioClassificacao,
} from "@/lib/domain/types";
import { chaveItemUnica, formatValorOuTaxa } from "@/lib/domain/statistics";
import { HelpTooltip } from "@/components/HelpTooltip";

interface AuditAnalyticsDashboardProps {
  resultado: ResultadoPesquisa;
  selectedKeys: Set<string>;
  estatisticasSelecionados: EstatisticasPrecos;
  criterioClassificacao?: CriterioClassificacao;
}

export function AuditAnalyticsDashboard({
  resultado,
  selectedKeys,
  estatisticasSelecionados,
  criterioClassificacao = "menor_preco",
}: AuditAnalyticsDashboardProps) {
  const [activeAuditTab, setActiveAuditTab] = useState<
    "graficos" | "memoria" | "descartados"
  >("graficos");
  const [buscaMemoria, setBuscaMemoria] = useState("");
  const [filtroClasseMemoria, setFiltroClasseMemoria] = useState("TODAS");
  const [buscaDescarte, setBuscaDescarte] = useState("");
  const [filtroMotivoDescarte, setFiltroMotivoDescarte] = useState("TODOS");

  const scatterData = useMemo(() => {
    const sorted = [...resultado.itens_candidatos].sort(
      (a, b) => a.valor_unitario - b.valor_unitario
    );
    return sorted.map((item, idx) => {
      const k = chaveItemUnica(item);
      const isSel = selectedKeys.has(k);
      return {
        index: idx + 1,
        key: k,
        valorUnitario: item.valor_unitario,
        selecionado: isSel ? item.valor_unitario : null,
        naoSelecionado: !isSel ? item.valor_unitario : null,
        orgao: item.orgao_gerenciador_uf,
        uf: item.uf,
        arp: item.numero_arp_licitacao,
        fornecedor: item.fornecedor,
        descricao: item.descricao_objeto,
        classificacao: item.aderencia,
      };
    });
  }, [resultado.itens_candidatos, selectedKeys]);

  const ufDistributionData = useMemo(() => {
    const counts = new Map<string, number>();
    resultado.itens_candidatos.forEach((item) => {
      const uf = item.uf || "N/I";
      counts.set(uf, (counts.get(uf) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([uf, total]) => ({ uf, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 12);
  }, [resultado.itens_candidatos]);

  const discardReasonsData = useMemo(() => {
    return Object.entries(resultado.resumo_descartes || {})
      .map(([motivo, total]) => ({ motivo, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [resultado.resumo_descartes]);

  const motivosUnicosDescarte = useMemo(() => {
    const set = new Set<string>();
    resultado.descartados.forEach((d) => set.add(d["Motivo do Descarte"]));
    return Array.from(set);
  }, [resultado.descartados]);

  const memoriaFiltrada = useMemo(() => {
    const q = buscaMemoria.trim().toLowerCase();
    return resultado.itens_candidatos.filter((item) => {
      if (
        filtroClasseMemoria !== "TODAS" &&
        item.aderencia !== filtroClasseMemoria
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.descricao_objeto.toLowerCase().includes(q) ||
        item.orgao_gerenciador_uf.toLowerCase().includes(q) ||
        item.uf.toLowerCase().includes(q) ||
        item.fornecedor.toLowerCase().includes(q) ||
        item.numero_arp_licitacao.toLowerCase().includes(q)
      );
    });
  }, [resultado.itens_candidatos, buscaMemoria, filtroClasseMemoria]);

  const descartadosFiltrados = useMemo(() => {
    const q = buscaDescarte.trim().toLowerCase();
    return resultado.descartados.filter((reg) => {
      if (
        filtroMotivoDescarte !== "TODOS" &&
        reg["Motivo do Descarte"] !== filtroMotivoDescarte
      ) {
        return false;
      }
      if (!q) return true;
      return (
        reg["Motivo do Descarte"].toLowerCase().includes(q) ||
        reg["Descrição do Objeto / Item"].toLowerCase().includes(q) ||
        reg["Órgão Gerenciador/UF"].toLowerCase().includes(q) ||
        reg["Nº da ARP / Controle PNCP"].toLowerCase().includes(q)
      );
    });
  }, [resultado.descartados, buscaDescarte, filtroMotivoDescarte]);

  const countClasseA = resultado.itens_candidatos.filter(
    (i) => i.aderencia === "A"
  ).length;
  const countClasseB = resultado.itens_candidatos.filter(
    (i) => i.aderencia === "B"
  ).length;

  return (
    <section aria-label="Painel de Auditoria e Gráficos" className="mb-8 space-y-6">
      {/* 4 Liquid Glass KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl bg-sky-500/12 border border-sky-500/20 flex items-center justify-center text-sky-700 dark:text-sky-300">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
              Bruto PNCP
            </span>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Atas Encontradas (Bruto)
            </p>
            <p className="font-heading text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {resultado.total_atas_encontradas}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Retornadas pela API de consulta do PNCP
            </p>
          </div>
        </div>

        <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/12 border border-cyan-500/20 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
              <Filter className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/10 text-cyan-800 dark:text-cyan-200 border border-cyan-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
              R1 · R2 · R4 · R7
            </span>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Atas no Escopo e Período
            </p>
            <p className="font-heading text-2xl font-extrabold text-sky-700 dark:text-sky-300 tabular-nums mt-0.5">
              {resultado.atas_validas_escopo_periodo}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Aprovadas nas regras de validade
            </p>
          </div>
        </div>

        <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Qualificados
            </span>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Itens Qualificados (A + B)
            </p>
            <p className="font-heading text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
              {resultado.itens_candidatos.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Classe A: <strong>{countClasseA}</strong> • Classe B:{" "}
              <strong>{countClasseB}</strong> (de {resultado.total_itens_avaliados})
            </p>
          </div>
        </div>

        <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl bg-rose-500/12 border border-rose-500/20 flex items-center justify-center text-rose-700 dark:text-rose-300">
              <XCircle className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-800 dark:text-rose-200 border border-rose-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              Expurgados
            </span>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Registros Descartados
            </p>
            <p className="font-heading text-2xl font-extrabold text-rose-700 dark:text-rose-400 tabular-nums mt-0.5">
              {resultado.descartados.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Auditáveis individualmente com motivo exato
            </p>
          </div>
        </div>
      </div>

      {/* API Status Verification Banner */}
      {resultado.conferencias_status_api &&
        resultado.conferencias_status_api.length > 0 && (
          <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Verificação de Consistência da API PNCP (Todos = Vigentes + Não vigentes):
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {resultado.conferencias_status_api.map((v) => (
                <span
                  key={v.termo}
                  className={`px-2.5 py-1 rounded-xl font-mono text-[11px] border ${
                    v.equacao_valida
                      ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-300"
                      : "bg-amber-500/10 border-amber-500/25 text-amber-800 dark:text-amber-300"
                  }`}
                >
                  <strong>{v.termo}</strong>: Todos ({v.todos}) = Vig (
                  {v.vigentes}) + NãoVig ({v.nao_vigentes}){" "}
                  {v.equacao_valida ? "✓" : "⚠"}
                </span>
              ))}
            </div>
          </div>
        )}

      {/* Navigation Tabs Container */}
      <div className="glass-panel rounded-3xl overflow-hidden shadow-glass-md">
        <div className="border-b border-slate-900/[0.08] dark:border-white/[0.08] px-4 py-3 flex flex-wrap items-center gap-2 bg-slate-900/[0.02] dark:bg-white/[0.02]">
          <button
            type="button"
            onClick={() => setActiveAuditTab("graficos")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeAuditTab === "graficos"
                ? "bg-gradient-to-r from-[#0b4a75] via-[#0369a1] to-[#0891b2] text-white shadow-ocean-glow"
                : "text-slate-600 dark:text-slate-300 hover:bg-sky-500/10 hover:text-sky-800 dark:hover:text-sky-200"
            }`}
          >
            <ScatterIcon className="w-4 h-4" />
            <span>Gráficos de Dispersão & Distribuição</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveAuditTab("memoria")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeAuditTab === "memoria"
                ? "bg-gradient-to-r from-[#0b4a75] via-[#0369a1] to-[#0891b2] text-white shadow-ocean-glow"
                : "text-slate-600 dark:text-slate-300 hover:bg-sky-500/10 hover:text-sky-800 dark:hover:text-sky-200"
            }`}
          >
            <Table2 className="w-4 h-4" />
            <span>
              Memória de Pesquisa ({resultado.itens_candidatos.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveAuditTab("descartados")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeAuditTab === "descartados"
                ? "bg-gradient-to-r from-[#0b4a75] via-[#0369a1] to-[#0891b2] text-white shadow-ocean-glow"
                : "text-slate-600 dark:text-slate-300 hover:bg-sky-500/10 hover:text-sky-800 dark:hover:text-sky-200"
            }`}
          >
            <AlertOctagon className="w-4 h-4" />
            <span>Registros Descartados ({resultado.descartados.length})</span>
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {activeAuditTab === "graficos" && (
            <div className="space-y-6">
              {/* Chart 1: Price Dispersion Scatter Plot */}
              <div className="p-4 sm:p-5 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="font-heading text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <ScatterIcon className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
                      {criterioClassificacao === "maior_desconto"
                        ? "Gráfico de Dispersão das Taxas de Desconto (%)"
                        : resultado.unidade_referencia_padrao &&
                          resultado.unidade_referencia_padrao !== "R$"
                        ? `Gráfico de Dispersão dos Preços Unitários (${resultado.unidade_referencia_padrao})`
                        : "Gráfico de Dispersão dos Preços Unitários Homologados (R$)"}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Pontos azul-ciano indicam itens selecionados para a consolidação; linhas tracejadas indicam a Média ({formatValorOuTaxa(estatisticasSelecionados.media, criterioClassificacao)}) e a Mediana ({formatValorOuTaxa(estatisticasSelecionados.mediana, criterioClassificacao)}) da seleção.
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-[#0284c7] ring-2 ring-sky-400/30" />
                      Selecionado na Consolidação
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-slate-400" />
                      Demais Itens Qualificados
                    </span>
                  </div>
                </div>

                {scatterData.length === 0 ? (
                  <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                    Sem itens qualificados para plotagem de dispersão.
                  </div>
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={scatterData}
                        margin={{ top: 15, right: 25, bottom: 10, left: 20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                        <XAxis
                          dataKey="index"
                          type="number"
                          name="Ordem"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          domain={[0, scatterData.length + 1]}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          tickFormatter={(v: number) =>
                            criterioClassificacao === "maior_desconto"
                              ? `${v}%`
                              : `R$ ${v}`
                          }
                        />
                        <Tooltip
                          content={({
                            active,
                            payload,
                          }: {
                            active?: boolean;
                            payload?: ReadonlyArray<{
                              payload?: {
                                valorUnitario: number;
                                classificacao: string;
                                descricao: string;
                                orgao: string;
                                arp: string;
                                fornecedor: string;
                              };
                            }>;
                          }) => {
                            const d = payload?.[0]?.payload;
                            if (!active || !d) return null;
                            return (
                              <div className="p-3 rounded-2xl bg-[#071a2f]/95 text-white text-xs shadow-glass-lg border border-sky-400/25 backdrop-blur-xl max-w-xs">
                                <div className="font-mono font-bold text-cyan-300 mb-1">
                                  {formatValorOuTaxa(d.valorUnitario, criterioClassificacao)} (Classe{" "}
                                  {d.classificacao})
                                </div>
                                <div className="font-medium line-clamp-2 mb-1 text-white">
                                  {d.descricao}
                                </div>
                                <div className="text-slate-300 text-[11px]">
                                  Órgão: {d.orgao}
                                </div>
                                <div className="text-slate-400 text-[11px]">
                                  {d.arp} • Fornecedor: {d.fornecedor || "—"}
                                </div>
                              </div>
                            );
                          }}
                        />
                        {estatisticasSelecionados.quantidade > 0 && (
                          <>
                            <ReferenceLine
                              y={estatisticasSelecionados.media}
                              stroke="#0b4a75"
                              strokeDasharray="5 5"
                              strokeWidth={2}
                              label={{
                                value: `Média: ${formatValorOuTaxa(
                                  estatisticasSelecionados.media,
                                  criterioClassificacao
                                )}`,
                                position: "insideTopRight",
                                fill: "#0369a1",
                                fontSize: 11,
                              }}
                            />
                            <ReferenceLine
                              y={estatisticasSelecionados.mediana}
                              stroke="#0d9488"
                              strokeDasharray="3 3"
                              strokeWidth={2}
                              label={{
                                value: `Mediana: ${formatValorOuTaxa(
                                  estatisticasSelecionados.mediana,
                                  criterioClassificacao
                                )}`,
                                position: "insideBottomRight",
                                fill: "#0d9488",
                                fontSize: 11,
                              }}
                            />
                          </>
                        )}
                        <Scatter
                          name="Selecionado"
                          dataKey="selecionado"
                          fill="#0284c7"
                        />
                        <Scatter
                          name="Qualificado (Não Selecionado)"
                          dataKey="naoSelecionado"
                          fill="#94A3B8"
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Charts 2 & 3: UF Distribution and Discard Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-4 sm:p-5 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03]">
                  <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
                    Itens Qualificados por UF
                  </h4>
                  {ufDistributionData.length === 0 ? (
                    <div className="h-48 flex items-center justify-center text-xs text-slate-400">
                      Sem dados por UF.
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={ufDistributionData}>
                          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                          <XAxis dataKey="uf" tick={{ fontSize: 11, fill: "#64748b" }} />
                          <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                          <Tooltip
                            content={({
                              active,
                              payload,
                              label,
                            }: {
                              active?: boolean;
                              payload?: ReadonlyArray<{ value?: unknown }>;
                              label?: string | number;
                            }) => {
                              if (!active || !payload || !payload.length) return null;
                              return (
                                <div className="px-3 py-2 rounded-xl bg-[#071a2f]/95 text-white text-xs shadow-glass-md border border-sky-400/25">
                                  <div className="font-mono font-bold text-cyan-300">
                                    UF {label}: {String(payload[0].value ?? 0)} item(ns)
                                  </div>
                                </div>
                              );
                            }}
                          />
                          <Bar
                            dataKey="total"
                            name="Itens"
                            radius={[8, 8, 0, 0]}
                          >
                            {ufDistributionData.map((_, i) => (
                              <Cell
                                key={i}
                                fill={i === 0 ? "#0891b2" : "#0b4a75"}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="p-4 sm:p-5 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03]">
                  <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
                    <AlertOctagon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    Principais Motivos de Descarte (Auditoria R1–R7)
                  </h4>
                  {discardReasonsData.length === 0 ? (
                    <div className="h-48 flex items-center justify-center text-xs text-slate-400">
                      Nenhum registro descartado.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {discardReasonsData.map((d) => {
                        const max = discardReasonsData[0]?.total || 1;
                        const pct = Math.max(
                          6,
                          Math.round((d.total / max) * 100)
                        );
                        return (
                          <div key={d.motivo} className="text-xs">
                            <div className="flex justify-between mb-1">
                              <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[80%]">
                                {d.motivo}
                              </span>
                              <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                                {d.total}
                              </span>
                            </div>
                            <div className="w-full h-2 bg-slate-900/[0.06] dark:bg-white/[0.08] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-rose-500 to-amber-500 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeAuditTab === "memoria" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={buscaMemoria}
                    onChange={(e) => setBuscaMemoria(e.target.value)}
                    placeholder="Pesquisar na Memória de Pesquisa por descrição, órgão, UF ou fornecedor..."
                    className="input-glass w-full pl-9 pr-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={filtroClasseMemoria}
                    onChange={(e) => setFiltroClasseMemoria(e.target.value)}
                    className="input-glass px-3 py-2 rounded-xl text-xs font-mono"
                  >
                    <option value="TODAS">
                      Classes A e B ({resultado.itens_candidatos.length})
                    </option>
                    <option value="A">Somente Classe A ({countClasseA})</option>
                    <option value="B">Somente Classe B ({countClasseB})</option>
                  </select>
                  <HelpTooltip
                    title="Filtro de Classe na Memória de Pesquisa"
                    options={[
                      {
                        label: "Classes A e B",
                        description: "Exibe todos os itens qualificados na pesquisa.",
                      },
                      {
                        label: "Somente Classe A",
                        description:
                          "Exibe apenas itens com 100% dos requisitos comprovados no texto da API.",
                      },
                      {
                        label: "Somente Classe B",
                        description:
                          "Exibe itens aprovados com ressalva para revisão manual.",
                      },
                    ]}
                    align="right"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-h-96 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/75 dark:bg-slate-950/40">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-600 dark:text-slate-300 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
                    <tr>
                      <th className="py-2.5 px-3">Aderência</th>
                      <th className="py-2.5 px-3 text-right">
                        {criterioClassificacao === "maior_desconto"
                          ? "Desconto (%)"
                          : resultado.unidade_referencia_padrao &&
                            resultado.unidade_referencia_padrao !== "R$"
                          ? `Valor Unit. (${resultado.unidade_referencia_padrao})`
                          : "Valor Unit."}
                      </th>
                      <th className="py-2.5 px-2">Unid.</th>
                      <th className="py-2.5 px-3">Descrição do Objeto</th>
                      <th className="py-2.5 px-3">Órgão/UF</th>
                      <th className="py-2.5 px-3">ARP</th>
                      <th className="py-2.5 px-3">Detalhe da Aderência</th>
                      <th className="py-2.5 px-2 text-center">Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                    {memoriaFiltrada.slice(0, 200).map((item, idx) => (
                      <tr
                        key={`${chaveItemUnica(item)}-${idx}`}
                        className="hover:bg-sky-500/[0.05] transition-colors"
                      >
                        <td className="py-2 px-3 font-mono font-bold">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] border ${
                              item.aderencia === "A"
                                ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/25"
                                : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25"
                            }`}
                          >
                            {item.aderencia}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold whitespace-nowrap tabular-nums">
                          <div className="flex items-center justify-end gap-1.5">
                            {item.normalizado && (
                              <span
                                title={
                                  item.formula_normalizacao
                                    ? `Cálculo normalizado (Lei 14.133/2021):\n${item.formula_normalizacao}\nOriginal: ${item.valor_original !== undefined ? `R$ ${item.valor_original.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "não informado"}`
                                    : `Preço normalizado. Original: R$ ${item.valor_original}`
                                }
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-500/25 cursor-help"
                              >
                                <Calculator className="w-3 h-3 shrink-0" />
                                <span className="hidden sm:inline">Norm.</span>
                              </span>
                            )}
                            <span>
                              {formatValorOuTaxa(item.valor_unitario, criterioClassificacao)}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 px-2 font-mono">
                          {item.normalizado && item.unidade_referencia ? (
                            <span
                              title={`Unidade de referência: ${item.unidade_referencia}`}
                              className="text-sky-700 dark:text-sky-300 font-semibold cursor-help"
                            >
                              {item.unidade_referencia.replace("R$/", "")}
                            </span>
                          ) : (
                            item.unidade_fornecimento || "—"
                          )}
                        </td>
                        <td className="py-2 px-3 max-w-xs line-clamp-2">
                          {item.descricao_objeto}
                        </td>
                        <td className="py-2 px-3 max-w-[180px] truncate">
                          {item.orgao_gerenciador_uf}
                        </td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap">
                          {item.numero_arp_licitacao}
                        </td>
                        <td className="py-2 px-3 text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                          {item.detalhe_aderencia}
                        </td>
                        <td className="py-2 px-2 text-center">
                          {item.link_ata_pncp && (
                            <a
                              href={item.link_ata_pncp}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex p-1.5 rounded-lg text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeAuditTab === "descartados" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={buscaDescarte}
                    onChange={(e) => setBuscaDescarte(e.target.value)}
                    placeholder="Pesquisar nos registros descartados por órgão, ARP ou descrição..."
                    className="input-glass w-full pl-9 pr-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={filtroMotivoDescarte}
                    onChange={(e) => setFiltroMotivoDescarte(e.target.value)}
                    className="input-glass px-3 py-2 rounded-xl text-xs"
                  >
                    <option value="TODOS">
                      Todos os motivos ({resultado.descartados.length})
                    </option>
                    {motivosUnicosDescarte.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <HelpTooltip
                    title="Filtro por Motivo de Descarte"
                    summary="Permite isolar os itens ou atas descartados por cada regra de auditoria (ex.: fora do período, município fora da lista, Aderência C, Regra R6)."
                    align="right"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-h-96 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/75 dark:bg-slate-950/40">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-600 dark:text-slate-300 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
                    <tr>
                      <th className="py-2.5 px-3">Nível</th>
                      <th className="py-2.5 px-3">Motivo do Descarte</th>
                      <th className="py-2.5 px-3">Descrição do Objeto / Item</th>
                      <th className="py-2.5 px-3">Órgão/UF</th>
                      <th className="py-2.5 px-2">Esfera</th>
                      <th className="py-2.5 px-3">Nº ARP / Controle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                    {descartadosFiltrados.slice(0, 200).map((reg, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-sky-500/[0.05] transition-colors"
                      >
                        <td className="py-2 px-3 font-mono font-semibold text-rose-600 dark:text-rose-400">
                          {reg.Nível}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900 dark:text-white">
                          {reg["Motivo do Descarte"]}
                        </td>
                        <td className="py-2 px-3 text-slate-500 dark:text-slate-400 max-w-md truncate">
                          {reg["Descrição do Objeto / Item"]}
                        </td>
                        <td className="py-2 px-3 max-w-[180px] truncate">
                          {reg["Órgão Gerenciador/UF"] || "—"}
                        </td>
                        <td className="py-2 px-2 font-mono">
                          {reg.Esfera || "—"}
                        </td>
                        <td className="py-2 px-3 font-mono">
                          {reg["Nº da ARP / Controle PNCP"] || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
