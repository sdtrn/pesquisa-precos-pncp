"use client";

import React, { useState, useMemo, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  X,
  History,
  Trash2,
  RotateCcw,
  Download,
  Upload,
  CalendarClock,
  Search,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import type { RegistroHistoricoPesquisa } from "@/lib/domain/types";
import { formatValorOuTaxa } from "@/lib/domain/statistics";
import { selecionarTodosItensOrdenados } from "@/lib/domain/pipeline";
import { TOP_N_ITENS_JANELA } from "@/data/constants";
import { gerarPlanilhaXlsx } from "@/lib/export/exporter-xlsx";
import { gerarRelatorioPdfA4 } from "@/lib/export/exporter-pdf";

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  historico: RegistroHistoricoPesquisa[];
  onRestoreEntry: (entry: RegistroHistoricoPesquisa) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function HistoryDrawer({
  isOpen,
  onClose,
  historico,
  onRestoreEntry,
  onDeleteEntry,
  onClearAll,
  onExportJson,
  onImportJson,
}: HistoryDrawerProps) {
  const [filtroTexto, setFiltroTexto] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const historicoFiltrado = useMemo(() => {
    const q = filtroTexto.trim().toLowerCase();
    if (!q) return historico;
    return historico.filter(
      (h) =>
        h.descricaoObjeto.toLowerCase().includes(q) ||
        h.dataHoraPesquisa.toLowerCase().includes(q) ||
        h.escopoOrgaos.toLowerCase().includes(q)
    );
  }, [historico, filtroTexto]);

  if (!isOpen) return null;

  const handleExportEntryXlsx = async (entry: RegistroHistoricoPesquisa) => {
    const critHist =
      entry.criterioClassificacao ||
      entry.resultado.criterio_classificacao ||
      "menor_preco";
    const todosOrdenados = selecionarTodosItensOrdenados(
      entry.resultado.itens_candidatos,
      entry.incluirRevisaoB,
      TOP_N_ITENS_JANELA,
      critHist
    );
    const idxSet = new Set(entry.indicesSelecionados);
    const selecionados = todosOrdenados.filter((_, i) => idxSet.has(i));
    const buf = await gerarPlanilhaXlsx(
      selecionados,
      todosOrdenados,
      entry.indicesSelecionados,
      entry.resultado.descartados,
      entry.criterioClassificacao,
      entry.resultado.unidade_referencia_padrao
    );
    const blob = new Blob([new Uint8Array(buf)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    downloadBlob(blob, `historico_pncp_${entry.id.slice(0, 10)}.xlsx`);
  };

  const handleExportEntryPdf = async (entry: RegistroHistoricoPesquisa) => {
    const critHist =
      entry.criterioClassificacao ||
      entry.resultado.criterio_classificacao ||
      "menor_preco";
    const todosOrdenados = selecionarTodosItensOrdenados(
      entry.resultado.itens_candidatos,
      entry.incluirRevisaoB,
      TOP_N_ITENS_JANELA,
      critHist
    );
    const idxSet = new Set(entry.indicesSelecionados);
    const selecionados = todosOrdenados.filter((_, i) => idxSet.has(i));
    const bytes = await gerarRelatorioPdfA4(
      entry.resultado,
      selecionados,
      entry.descricaoObjeto,
      entry.criterioClassificacao
    );
    const blob = new Blob([new Uint8Array(bytes)], {
      type: "application/pdf",
    });
    downloadBlob(blob, `historico_pesquisa_precos_${entry.id.slice(0, 10)}.pdf`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportJson(text);
    e.target.value = "";
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/65 backdrop-blur-md">
      <motion.div
        initial={shouldReduceMotion ? false : { x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="glass-panel-strong border-l border-slate-900/10 dark:border-white/10 w-full max-w-xl h-full flex flex-col shadow-glass-lg"
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#071a2f] via-[#0b4a75] to-[#0891b2] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
              <History className="w-4 h-4 text-cyan-200" />
            </div>
            <div>
              <h2 className="font-heading text-base font-bold">
                Histórico de Pesquisas Salvas
              </h2>
              <p className="text-xs text-sky-100/85">
                Armazenado localmente no navegador com carimbo de data/hora
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Fechar histórico de pesquisas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Backup Bar */}
        <div className="p-4 border-b border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-900/[0.02] dark:bg-white/[0.02] space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filtroTexto}
              onChange={(e) => setFiltroTexto(e.target.value)}
              placeholder="Filtrar por objeto, data da pesquisa ou escopo..."
              className="input-glass w-full pl-9 pr-3 py-2 rounded-xl text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onExportJson}
                disabled={historico.length === 0}
                className="btn-glass inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Exportar Backup JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-glass inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Importar JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {historico.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpar Tudo</span>
              </button>
            )}
          </div>
        </div>

        {/* Saved Searches List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {historicoFiltrado.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Nenhuma pesquisa salva encontrada no histórico.
            </div>
          ) : (
            historicoFiltrado.map((entry) => (
              <div
                key={entry.id}
                className="p-4 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.04] hover:border-sky-500/35 transition-all shadow-glass-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/20 text-[11px] font-mono font-semibold mb-1.5">
                      <CalendarClock className="w-3.5 h-3.5" />
                      <span>Data: {entry.dataHoraPesquisa}</span>
                    </div>
                    <h3 className="font-heading text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                      {entry.descricaoObjeto}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                    title="Excluir pesquisa do histórico"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded-md bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-slate-300">
                    Escopo: <strong>{entry.escopoOrgaos}</strong>
                    {entry.regiaoSelecionada
                      ? ` (Região ${entry.regiaoSelecionada})`
                      : entry.ufSelecionada
                      ? ` (${entry.ufSelecionada})`
                      : ""}
                  </span>
                  {entry.apenasMunicipiosBilionarios !== undefined && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-slate-300">
                      Municípios:{" "}
                      <strong>
                        {entry.apenasMunicipiosBilionarios ? "≥ R$ 1 bi" : "Todos"}
                      </strong>
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-md bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-slate-300">
                    Status: <strong>{entry.statusAta}</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 font-mono">
                    {entry.periodoAplicado}
                  </span>
                  {entry.modoNormalizacao && (
                    <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/20">
                      Norm.:{" "}
                      <strong>
                        {entry.modoNormalizacao === "posto_mes"
                          ? "Posto/mês"
                          : entry.modoNormalizacao === "veiculo_mes"
                          ? "Veículo/mês"
                          : entry.modoNormalizacao === "auto"
                          ? "Auto"
                          : "Desativada"}
                      </strong>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.04] text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                      Selecionados
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {entry.itensSelecionadosCount} ARP(s)
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                      {entry.criterioClassificacao === "maior_desconto"
                        ? "Média Desconto (%)"
                        : entry.resultado.unidade_referencia_padrao &&
                          entry.resultado.unidade_referencia_padrao !== "R$"
                        ? `Média Unitária (${entry.resultado.unidade_referencia_padrao})`
                        : "Média Unitária"}
                    </span>
                    <span className="font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                      {formatValorOuTaxa(
                        entry.mediaSelecionados,
                        entry.criterioClassificacao
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreEntry(entry);
                      onClose();
                    }}
                    className="btn-ocean-primary flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurar Pesquisa</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportEntryXlsx(entry)}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/25 transition-colors"
                    title="Baixar planilha Excel (.xlsx) desta pesquisa salva"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportEntryPdf(entry)}
                    className="btn-glass inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold"
                    title="Baixar relatório PDF (.pdf) desta pesquisa salva"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}
