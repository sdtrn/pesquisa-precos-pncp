"use client";

import React from "react";
import { Loader2, StopCircle, CheckCircle2 } from "lucide-react";

export interface ProgressoStream {
  msg: string;
  frac: number;
  parcial?: {
    totalAtasEncontradas?: number;
    atasValidasEscopoPeriodo?: number;
    totalItensAvaliados?: number;
  };
}

interface LiveProgressBannerProps {
  progresso: ProgressoStream | null;
  isSearching: boolean;
  onCancel: () => void;
}

export function LiveProgressBanner({
  progresso,
  isSearching,
  onCancel,
}: LiveProgressBannerProps) {
  if (!isSearching && (!progresso || (progresso.frac || 0) < 0.98)) return null;

  const pct = progresso
    ? Math.min(100, Math.max(3, Math.round((progresso.frac || 0) * 100)))
    : 10;

  return (
    <div className="mb-6 rounded-3xl glass-panel border-sky-500/30 p-5 shadow-glass-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-3">
          {isSearching ? (
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/25 flex items-center justify-center shrink-0">
              <Loader2 className="w-5 h-5 text-sky-600 dark:text-sky-400 animate-spin" />
            </div>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
          )}
          <div>
            <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
              {isSearching
                ? `Varredura Auditável PNCP em Andamento (${pct}%)`
                : "Varredura Concluída com Sucesso"}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {progresso?.msg ??
                "Conectando aos serviços de consulta e resultados do Portal Nacional de Contratações Públicas..."}
            </p>
          </div>
        </div>

        {isSearching && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 dark:text-rose-300 transition-colors self-start sm:self-auto"
          >
            <StopCircle className="w-4 h-4" />
            <span>Interromper</span>
          </button>
        )}
      </div>

      {/* Shimmer Progress Bar */}
      <div className="w-full h-2.5 bg-slate-900/[0.07] dark:bg-white/[0.08] rounded-full overflow-hidden mb-3.5">
        <div
          className={`h-full rounded-full bg-gradient-to-r from-[#0b4a75] via-[#0284c7] to-[#2dd4bf] transition-all duration-300 ${
            isSearching ? "progress-shimmer" : ""
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Real-time Counters */}
      {progresso?.parcial && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">
              Atas Encontradas (Bruto)
            </span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
              {progresso.parcial.totalAtasEncontradas ?? 0}
            </span>
          </div>

          <div className="px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">
              Atas no Escopo/Período
            </span>
            <span className="font-mono font-bold tabular-nums text-sky-700 dark:text-sky-300">
              {progresso.parcial.atasValidasEscopoPeriodo ?? 0}
            </span>
          </div>

          <div className="px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">
              Itens Avaliados
            </span>
            <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {progresso.parcial.totalItensAvaliados ?? 0}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
