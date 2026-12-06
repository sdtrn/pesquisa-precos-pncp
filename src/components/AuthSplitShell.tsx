"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Scale,
  BarChart3,
  FileSpreadsheet,
  Award,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";
import { usePncpTheme } from "@/components/usePncpTheme";

interface AuthSplitShellProps {
  children: React.ReactNode;
}

export function AuthSplitShell({ children }: AuthSplitShellProps) {
  // Sincronização compartilhada via pncp_theme (Light Editorial Glass padrão)
  const { darkMode, mounted, toggleDarkMode } = usePncpTheme();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-12 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Left Editorial Showcase — Oceano Obsidian */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between p-10 xl:p-12 bg-[#050d18] text-white relative overflow-hidden border-r border-sky-400/15 select-none">
        {/* Ambient ocean radial glow + architectural micro-grid */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(42rem 30rem at 12% 8%, rgba(14, 165, 233, 0.24), transparent 60%), radial-gradient(34rem 26rem at 92% 96%, rgba(20, 184, 166, 0.18), transparent 60%), linear-gradient(rgba(125, 211, 252, 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(125, 211, 252, 0.04) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 100% 100%, 36px 36px, 36px 36px",
          }}
        />

        {/* Top Brand Lockup */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0b4a75] via-[#0369a1] to-[#0891b2] flex items-center justify-center shadow-ocean-glow border border-sky-300/35 shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-heading text-lg font-bold tracking-tight text-white">
              Pesquisa de Preços no PNCP
            </h1>
            <p className="text-xs text-sky-300/90">
              Governança, Conformidade e Rastreabilidade
            </p>
          </div>
        </div>

        {/* Central Hero Copy & Architectural Pillars */}
        <div className="relative z-10 my-8 space-y-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide bg-sky-400/10 text-sky-200 border border-sky-400/25 backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              Lei nº 14.133/2021 • IN SEGES/ME nº 65/2021
            </span>
            <h2 className="font-heading text-3xl xl:text-[2.15rem] font-extrabold tracking-tight text-white leading-[1.14]">
              Pesquisa de Preços com{" "}
              <span className="bg-gradient-to-r from-sky-300 via-cyan-300 to-teal-300 bg-clip-text text-transparent">
                Rigor Metodológico
              </span>{" "}
              e Auditoria Automatizada.
            </h2>
            <p className="text-xs xl:text-sm text-slate-300/90 leading-relaxed max-w-lg">
              Consulte Atas de Registro de Preços do Portal Nacional de Contratações Públicas com filtragem estrita, expurgo estatístico auditável e conformidade normativa.
            </p>
          </div>

          <div className="space-y-3">
            {/* Pillar 1 */}
            <div className="p-3.5 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/[0.09] hover:border-sky-400/35 transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center shrink-0 mt-0.5">
                  <Scale className="w-4 h-4 text-sky-300" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Auditoria Automática R1–R7
                  </h3>
                  <p className="text-xs text-slate-300/85 mt-0.5 leading-relaxed">
                    Validação estrita de esfera, vigência (
                    <code className="font-mono text-[11px] text-cyan-200">
                      America/Recife
                    </code>
                    ), municípios ≥ R$ 1 bilhão e unidade homologada.
                  </p>
                </div>
              </div>
            </div>

            {/* Pillar 2 */}
            <div className="p-3.5 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/[0.09] hover:border-teal-400/35 transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-400/25 flex items-center justify-center shrink-0 mt-0.5">
                  <BarChart3 className="w-4 h-4 text-teal-300" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Saneamento Estatístico
                  </h3>
                  <p className="text-xs text-slate-300/85 mt-0.5 leading-relaxed">
                    Expurgo assistido de outliers por Intervalo Interquartil (IQR) e Mediana com memória de cálculo.
                  </p>
                </div>
              </div>
            </div>

            {/* Pillar 3 */}
            <div className="p-3.5 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/[0.09] hover:border-cyan-400/35 transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center shrink-0 mt-0.5">
                  <FileSpreadsheet className="w-4 h-4 text-cyan-300" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Exportação Tripla Auditável
                  </h3>
                  <p className="text-xs text-slate-300/85 mt-0.5 leading-relaxed">
                    Emissão imediata de planilha Excel (
                    <code className="font-mono text-[11px] text-cyan-200">
                      .xlsx
                    </code>{" "}
                    A4 com fórmulas), Relatório Técnico em PDF e CSV.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Independent Initiative Disclaimer Box */}
        <div className="relative z-10 p-4 rounded-2xl bg-white/[0.03] backdrop-blur-md border border-sky-300/15">
          <div className="flex items-start gap-2.5">
            <Award className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-300/90 leading-relaxed">
              Iniciativa pessoal e independente idealizada e desenvolvida por{" "}
              <span className="text-white font-semibold">Sérgio Dantas Torres</span>{" "}
              para apoio técnico à pesquisa de preços. Esta aplicação privada não possui vínculo institucional, representação, chancela ou patrocínio oficial de órgãos públicos.
            </p>
          </div>
        </div>
      </aside>

      {/* Right Form Area — Light Editorial Glass / Dark Obsidian */}
      <main className="lg:col-span-7 flex flex-col justify-between min-h-screen bg-gov-mesh px-4 sm:px-6 lg:px-12 py-6">
        <header className="flex items-center justify-between w-full max-w-md mx-auto lg:max-w-none">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#071a2f] via-[#0b4a75] to-[#0891b2] flex items-center justify-center border border-sky-300/30 shadow-ocean-glow">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="block font-heading text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Pesquisa de Preços no PNCP
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                Lei nº 14.133/2021
              </span>
            </div>
          </div>

          <div className="hidden lg:block">
            <Link
              href="/"
              className="text-xs font-medium text-slate-500 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300 transition-colors"
            >
              ← Voltar à página inicial
            </Link>
          </div>

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Alternar tema claro ou escuro"
            className="btn-glass min-h-[44px] min-w-[44px] cursor-pointer inline-flex items-center justify-center rounded-xl p-2.5"
            title={
              mounted && darkMode
                ? "Mudar para Light Editorial Glass"
                : "Mudar para Dark Obsidian Glass"
            }
          >
            {mounted && darkMode ? (
              <Sun className="w-5 h-5 text-sky-300" />
            ) : (
              <Moon className="w-5 h-5 text-ocean-700" />
            )}
          </button>
        </header>

        {/* Centered Liquid Glass Card */}
        <div className="ocean-enter max-w-md w-full mx-auto my-auto glass-panel-strong rounded-3xl shadow-glass-lg p-6 sm:p-8">
          {children}
        </div>

        {/* Bottom Compact Disclaimer for Mobile */}
        <footer className="lg:hidden text-center max-w-md mx-auto pt-4 pb-2">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Iniciativa pessoal e independente idealizada e desenvolvida por Sérgio Dantas Torres para apoio técnico à pesquisa de preços. Esta aplicação privada não possui vínculo institucional, representação, chancela ou patrocínio oficial de órgãos públicos.
          </p>
        </footer>
      </main>
    </div>
  );
}
