"use client";

import React, { useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  FileDown,
  ListChecks,
  BookmarkPlus,
  ExternalLink,
  Download,
  FileArchive,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Calculator,
} from "lucide-react";
import type {
  CriterioClassificacao,
  ItemCandidato,
  ResultadoPesquisa,
  EstatisticasPrecos,
} from "@/lib/domain/types";
import {
  gerarPlanilhaXlsx,
  descreverArquivosEvidenciaItem,
} from "@/lib/export/exporter-xlsx";
import { gerarCsvConsolidado } from "@/lib/export/exporter-csv";
import { gerarRelatorioPdfA4 } from "@/lib/export/exporter-pdf";
import { chaveItemUnica, formatValorOuTaxa } from "@/lib/domain/statistics";
import {
  DECLARACAO_INDEPENDENCIA_TEXTO,
  TERMO_DE_USO_DISCLAIMER_TEXTO,
} from "@/data/constants";

interface ConsolidatedReportPanelProps {
  descricaoObjeto: string;
  resultado: ResultadoPesquisa;
  candidatosTop20: ItemCandidato[];
  itensSelecionados: ItemCandidato[];
  indicesSelecionados: number[];
  estatisticas: EstatisticasPrecos;
  criterioClassificacao?: CriterioClassificacao;
  onOpenTop20Modal: () => void;
  onSaveToHistoryManual: () => void;
  savedNotice: string | null;
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ConsolidatedReportPanel({
  descricaoObjeto,
  resultado,
  candidatosTop20,
  itensSelecionados,
  indicesSelecionados,
  estatisticas,
  criterioClassificacao = "menor_preco",
  onOpenTop20Modal,
  onSaveToHistoryManual,
  savedNotice,
}: ConsolidatedReportPanelProps) {
  const [isExportingXlsx, setIsExportingXlsx] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const ehDesconto = criterioClassificacao === "maior_desconto";

  const unidadeRefAtiva =
    resultado.unidade_referencia_padrao ||
    itensSelecionados.find((i) => i.unidade_referencia)?.unidade_referencia ||
    "R$";
  const temUnidadeEspecial =
    !ehDesconto && Boolean(unidadeRefAtiva && unidadeRefAtiva !== "R$");

  const handleDownloadXlsx = async () => {
    try {
      setIsExportingXlsx(true);
      const buffer = await gerarPlanilhaXlsx(
        itensSelecionados,
        candidatosTop20,
        indicesSelecionados,
        resultado.descartados,
        criterioClassificacao,
        resultado.unidade_referencia_padrao
      );
      const blob = new Blob([new Uint8Array(buffer)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const stamp = new Date().toISOString().slice(0, 10);
      triggerBrowserDownload(blob, `pesquisa_precos_pncp_${stamp}.xlsx`);
    } finally {
      setIsExportingXlsx(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      const bytes = await gerarRelatorioPdfA4(
        resultado,
        itensSelecionados,
        descricaoObjeto,
        criterioClassificacao
      );
      const blob = new Blob([new Uint8Array(bytes)], {
        type: "application/pdf",
      });
      const stamp = new Date().toISOString().slice(0, 10);
      triggerBrowserDownload(blob, `relatorio_pesquisa_precos_pncp_${stamp}.pdf`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCsv = () => {
    const csvContent = gerarCsvConsolidado(itensSelecionados, criterioClassificacao);
    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const stamp = new Date().toISOString().slice(0, 10);
    triggerBrowserDownload(blob, `pesquisa_precos_pncp_${stamp}.csv`);
  };

  return (
    <section
      aria-label="Relatório Consolidado e Evidências Documentais"
      className="space-y-6 mb-10"
    >
      {/* Main Consolidated Card */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 shadow-glass-md">
        {/* Top Action & Export Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                Tabela Consolidada de Pesquisa de Preços
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-gradient-to-r from-[#0b4a75] to-[#0891b2] text-white shadow-glass-sm">
                {itensSelecionados.length} ARP(s) selecionada(s)
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Pesquisa realizada em{" "}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {resultado.momento_consulta}
              </strong>{" "}
              (Horário de Recife)
            </p>
          </div>

          {/* Export & Selection Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenTop20Modal}
              className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-sky-800 dark:text-sky-200 border-sky-500/30"
            >
              <ListChecks className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
              <span>
                {ehDesconto
                  ? "Selecionar entre todas as taxas de desconto"
                  : "Selecionar entre todos os preços encontrados"}
              </span>
            </button>

            <button
              type="button"
              onClick={onSaveToHistoryManual}
              className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold"
              title="Salvar ou atualizar esta seleção no Histórico de Pesquisas"
            >
              <BookmarkPlus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Salvar no Histórico</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadXlsx}
              disabled={itensSelecionados.length === 0 || isExportingXlsx}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 shadow-sm border border-emerald-300/25 disabled:opacity-50 transition-all"
            >
              {isExportingXlsx ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-4 h-4" />
              )}
              <span>Baixar Excel (.xlsx A4)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={itensSelecionados.length === 0 || isExportingPdf}
              className="btn-ocean-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
            >
              {isExportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              <span>Relatório em PDF (.pdf)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={itensSelecionados.length === 0}
              className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {savedNotice && (
          <div className="mt-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{savedNotice}</span>
          </div>
        )}

        {/* Executive Statistical Highlight Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 my-5">
          <div className="glass-hero p-3.5 rounded-2xl">
            <span className="text-[10px] uppercase tracking-wider text-sky-200/85 block mb-1">
              {ehDesconto
                ? "Média das Taxas"
                : temUnidadeEspecial
                ? `Média Final (${unidadeRefAtiva})`
                : "Média Unitária Final"}
            </span>
            <span className="font-mono text-lg font-bold text-sky-100 tabular-nums">
              {formatValorOuTaxa(estatisticas.media, criterioClassificacao)}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08]">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              {temUnidadeEspecial ? `Mediana (${unidadeRefAtiva})` : "Mediana"}
            </span>
            <span className="font-mono text-base font-bold text-teal-700 dark:text-teal-300 tabular-nums">
              {formatValorOuTaxa(estatisticas.mediana, criterioClassificacao)}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08]">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              {ehDesconto
                ? "Menor Taxa"
                : temUnidadeEspecial
                ? `Menor Preço (${unidadeRefAtiva})`
                : "Menor Preço"}
            </span>
            <span className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
              {formatValorOuTaxa(estatisticas.menor, criterioClassificacao)}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08]">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              {ehDesconto
                ? "Maior Taxa"
                : temUnidadeEspecial
                ? `Maior Preço (${unidadeRefAtiva})`
                : "Maior Preço"}
            </span>
            <span className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
              {formatValorOuTaxa(estatisticas.maior, criterioClassificacao)}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08]">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              {temUnidadeEspecial ? `Desvio Padrão (${unidadeRefAtiva})` : "Desvio Padrão"}
            </span>
            <span className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
              {formatValorOuTaxa(estatisticas.desvioPadrao, criterioClassificacao)}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08]">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              Coef. Variação (CV%)
            </span>
            <span className="font-mono text-base font-bold text-sky-700 dark:text-sky-300 tabular-nums">
              {estatisticas.coeficienteVariacao.toFixed(2).replace(".", ",")}%
            </span>
          </div>
        </div>

        {/* Consolidated Parecer Table */}
        {itensSelecionados.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-900/15 dark:border-white/15 text-center text-xs text-slate-500 dark:text-slate-400">
            Nenhum item selecionado para a consolidação. Clique em{" "}
            <button
              type="button"
              onClick={onOpenTop20Modal}
              className="font-bold text-sky-700 dark:text-sky-300 underline"
            >
              {ehDesconto
                ? "Selecionar entre todas as taxas de desconto"
                : "Selecionar entre todos os preços encontrados"}
            </button>{" "}
            para compor sua cesta de preços.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/75 dark:bg-slate-950/40">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gradient-to-r from-[#071a2f] via-[#0b4a75] to-[#0a3a5c] text-white uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3">Descrição do objeto</th>
                  <th className="py-3 px-3 text-right">
                    {ehDesconto
                      ? "Taxa de Desconto (%)"
                      : temUnidadeEspecial
                      ? `Valor Unitário (${unidadeRefAtiva})`
                      : "Valor Unitário (R$)"}
                  </th>
                  <th className="py-3 px-2 text-center">Item/Lote</th>
                  <th className="py-3 px-2 text-center">Adesão</th>
                  <th className="py-3 px-3">Nº da ARP / Licitação</th>
                  <th className="py-3 px-2 text-center">Data de Assinatura</th>
                  <th className="py-3 px-3">Órgão Gerenciador/UF</th>
                  <th className="py-3 px-3">Fornecedor</th>
                  <th className="py-3 px-2 text-center">Link PNCP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                {itensSelecionados.map((item) => (
                  <tr
                    key={chaveItemUnica(item)}
                    className="hover:bg-sky-500/[0.05] transition-colors"
                  >
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white max-w-xs">
                      {item.descricao_objeto}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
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
                    <td className="py-2.5 px-2 text-center whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded-md font-mono font-semibold text-[11px] bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/20">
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
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {item.numero_arp_licitacao}
                      </div>
                      <div className="text-[10px] text-slate-500 font-sans">
                        Item: {item.numero_item_lote}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[11px] whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {item.data_assinatura || "—"}
                    </td>
                    <td className="py-2.5 px-3 max-w-[200px]">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {item.orgao_gerenciador_uf}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {item.esfera} • Vig: {item.data_fim_vigencia}
                      </div>
                    </td>
                    <td
                      className="py-2.5 px-3 max-w-[200px] truncate text-slate-700 dark:text-slate-300"
                      title={item.fornecedor}
                    >
                      {item.fornecedor}
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      {(() => {
                        const ev = descreverArquivosEvidenciaItem(item);
                        return (
                          <div className="flex flex-col items-center gap-1">
                            {ev.linkPncp && (
                              <a
                                href={ev.linkPncp}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/20 font-semibold hover:bg-sky-500/20 whitespace-nowrap transition-colors"
                              >
                                <span>Página PNCP</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {ev.termosAditivos.map((adit, idxAdit) => (
                              <a
                                key={`${adit.url}-${idxAdit}`}
                                href={adit.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={adit.rotulo}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25 text-[10px] font-semibold hover:underline whitespace-nowrap"
                              >
                                <Download className="w-2.5 h-2.5" />
                                <span className="max-w-[125px] truncate">
                                  {adit.rotulo}
                                </span>
                              </a>
                            ))}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))}

                {/* Final Highlighted Average Row */}
                <tr className="bg-sky-500/10 dark:bg-sky-500/15 font-bold text-slate-900 dark:text-white border-t-2 border-sky-600/60 dark:border-sky-400/60">
                  <td className="py-3 px-3 font-heading uppercase tracking-wide">
                    {ehDesconto
                      ? "MÉDIA DAS TAXAS DE DESCONTO"
                      : temUnidadeEspecial
                      ? `MÉDIA DOS PREÇOS UNITÁRIOS (${unidadeRefAtiva})`
                      : "MÉDIA DOS VALORES UNITÁRIOS"}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-sm tabular-nums text-sky-800 dark:text-sky-200">
                    {formatValorOuTaxa(estatisticas.media, criterioClassificacao)}
                  </td>
                  <td
                    colSpan={7}
                    className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300 font-normal"
                  >
                    Fórmula na planilha Excel exportada:{" "}
                    <code className="font-mono font-semibold text-sky-800 dark:text-sky-200">
                      =AVERAGE(B2:B{itensSelecionados.length + 1})
                    </code>{" "}
                    • Mediana:{" "}
                    <strong>
                      {formatValorOuTaxa(estatisticas.mediana, criterioClassificacao)}
                    </strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Documentary Evidence Cards */}
      {itensSelecionados.length > 0 && (
        <div className="glass-panel rounded-3xl p-5 sm:p-6 shadow-glass-sm">
          <div className="mb-4">
            <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <FileArchive className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
              Evidências Documentais: Links das ARPs Iniciais e Termos Aditivos (
              {itensSelecionados.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Acesse diretamente a página oficial de cada Ata no PNCP, baixe o PDF da ARP Inicial e confira eventuais Termos Aditivos vinculados.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {itensSelecionados.map((ata) => {
              const ev = descreverArquivosEvidenciaItem(ata);

              return (
                <div
                  key={chaveItemUnica(ata)}
                  className="p-4 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.04] hover:border-sky-500/35 transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/20">
                        {ata.numero_arp_licitacao}
                      </span>
                      <span className="text-xs font-mono font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                        {formatValorOuTaxa(ata.valor_unitario, criterioClassificacao)}
                      </span>
                    </div>

                    <div className="font-semibold text-xs text-slate-900 dark:text-white line-clamp-2 mb-1">
                      {ata.orgao_gerenciador_uf}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      Item {ata.numero_item_lote}: {ata.descricao_objeto}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2.5 border-t border-slate-900/[0.06] dark:border-white/[0.08]">
                    <div className="flex flex-wrap items-center gap-2">
                      {ev.linkPncp && (
                        <a
                          href={ev.linkPncp}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-ocean-primary flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Página PNCP</span>
                        </a>
                      )}

                      {ev.arpInicial.url && ev.arpInicial.url !== ev.linkPncp && (
                        <a
                          href={ev.arpInicial.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={ev.arpInicial.titulo}
                          className="btn-glass flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold"
                        >
                          <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                          <span>PDF ARP Inicial</span>
                        </a>
                      )}
                    </div>

                    {ev.termosAditivos.length > 0 && (
                      <div className="pt-2 border-t border-dashed border-amber-500/30 space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center justify-between">
                          <span>Termos Aditivos / Prorrogações</span>
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-900 dark:text-amber-200 font-mono">
                            {ev.termosAditivos.length}
                          </span>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {ev.termosAditivos.map((adit, idxAdit) => (
                            <a
                              key={`${adit.url}-${idxAdit}`}
                              href={adit.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/25 transition-colors"
                            >
                              <span className="inline-flex items-center gap-1.5 truncate">
                                <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                <span className="truncate">{adit.rotulo}</span>
                              </span>
                              <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Declaração de Independência e Termo de Uso (Disclaimer) */}
      <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.08] dark:bg-amber-500/[0.07] p-4 text-xs text-amber-950 dark:text-amber-200 space-y-2">
        <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>Declaração de Independência Institucional e Termo de Uso (Disclaimer)</span>
        </div>
        <p className="font-semibold text-slate-800 dark:text-slate-200">
          {DECLARACAO_INDEPENDENCIA_TEXTO}
        </p>
        <p className="text-slate-600 dark:text-slate-400">
          {TERMO_DE_USO_DISCLAIMER_TEXTO}
        </p>
      </div>
    </section>
  );
}
