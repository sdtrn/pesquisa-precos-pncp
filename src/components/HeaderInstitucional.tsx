"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  History,
  Sun,
  Moon,
  Building2,
  Users,
  Activity,
  LogOut,
  Search,
} from "lucide-react";

export interface HeaderInstitucionalProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  historicoCount?: number;
  onOpenHistory?: () => void;
  onOpenMunicipiosModal?: () => void;
  activeRoute?: "/" | "/historico" | "/usuarios";
  usuarioLogado?: {
    id: number;
    nome: string;
    email: string;
    perfil: "admin" | "consulta";
  } | null;
  onLogout?: () => void;
}

function getInitials(nome?: string, email?: string): string {
  const source = (nome || email || "US").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function HeaderInstitucional({
  darkMode,
  onToggleDarkMode,
  historicoCount = 0,
  onOpenHistory,
  onOpenMunicipiosModal,
  activeRoute = "/",
  usuarioLogado,
  onLogout,
}: HeaderInstitucionalProps) {
  const isAdmin = usuarioLogado?.perfil === "admin";

  const navLinkClass = (active: boolean) =>
    active
      ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#0b4a75] via-[#0369a1] to-[#0891b2] shadow-ocean-glow border border-sky-300/30 transition-all"
      : "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-500/10 hover:text-sky-800 dark:hover:text-sky-200 border border-transparent hover:border-sky-500/20 transition-all";

  return (
    <header className="sticky top-0 z-30 glass-panel-strong border-b border-slate-900/[0.07] dark:border-slate-100/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Brand Lockup */}
        <Link
          href="/"
          className="flex items-center gap-3 group min-w-0"
          title="Ir para Pesquisa de Preços no PNCP"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#071a2f] via-[#0b4a75] to-[#0891b2] flex items-center justify-center shadow-ocean-glow border border-sky-300/30 shrink-0 transition-transform duration-200 group-hover:scale-[1.03]">
            <ShieldCheck className="w-5 h-5 text-sky-100" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-heading text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                Pesquisa de Preços PNCP
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200 border border-sky-500/20">
                <span className="status-dot-pulse" />
                Auditoria R1–R7
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Lei nº 14.133/2021 • Fuso{" "}
              <code className="font-mono text-[10px] text-sky-700 dark:text-sky-300">
                America/Recife
              </code>
            </p>
          </div>
        </Link>

        {/* Right: Navigation Pills & Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {isAdmin && (
            <nav
              aria-label="Navegação da plataforma"
              className="flex items-center gap-1 p-1 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08]"
            >
              <Link href="/" className={navLinkClass(activeRoute === "/")}>
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pesquisa</span>
              </Link>

              <Link
                href="/historico"
                className={navLinkClass(activeRoute === "/historico")}
                title="Painel de Auditoria de Pesquisas e Registros PNCP"
              >
                <Activity className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Auditoria & Acessos</span>
              </Link>

              <Link
                href="/usuarios"
                className={navLinkClass(activeRoute === "/usuarios")}
                title="Gestão de Usuários e Permissões RBAC"
              >
                <Users className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Usuários</span>
              </Link>
            </nav>
          )}

          {isAdmin && onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold"
              title="Consultar pesquisas salvas localmente"
            >
              <History className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="hidden md:inline">Salvas</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-sky-500/15 text-sky-800 dark:bg-sky-400/20 dark:text-sky-200 tabular-nums">
                {historicoCount}
              </span>
            </button>
          )}

          {onOpenMunicipiosModal && (
            <button
              type="button"
              onClick={onOpenMunicipiosModal}
              className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium"
              title="Consultar lista dos 177 municípios brasileiros com orçamento >= R$ 1 bilhão"
            >
              <Building2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="hidden lg:inline">177 Municípios</span>
              <span className="lg:hidden">177 Mun.</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Alternar tema claro ou escuro"
            className="btn-glass w-9 h-9 inline-grid place-items-center rounded-xl"
            title={darkMode ? "Mudar para Light Editorial Glass" : "Mudar para Dark Obsidian Glass"}
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-sky-300" />
            ) : (
              <Moon className="w-4 h-4 text-ocean-700" />
            )}
          </button>

          {usuarioLogado && (
            <div className="flex items-center gap-2 pl-2 ml-0.5 border-l border-slate-900/10 dark:border-white/10">
              <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-slate-900/[0.07] dark:border-white/10 shadow-glass-sm">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#0b4a75] via-[#0369a1] to-[#0891b2] text-white flex items-center justify-center font-heading font-bold text-[11px] shrink-0">
                  {getInitials(usuarioLogado.nome, usuarioLogado.email)}
                </div>
                <div className="flex flex-col leading-tight min-w-0">
                  <span
                    className="text-xs font-semibold text-slate-900 dark:text-white max-w-[130px] truncate"
                    title={usuarioLogado.nome || usuarioLogado.email}
                  >
                    {usuarioLogado.nome || usuarioLogado.email}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 max-w-[130px] truncate">
                    {usuarioLogado.email}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    usuarioLogado.perfil === "admin"
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                      : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      usuarioLogado.perfil === "admin" ? "bg-emerald-500" : "bg-sky-500"
                    }`}
                  />
                  {usuarioLogado.perfil === "admin" ? "admin" : "consulta"}
                </span>
              </div>

              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="btn-glass inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-400/30"
                  title="Encerrar sessão segura (Logout)"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sair</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
