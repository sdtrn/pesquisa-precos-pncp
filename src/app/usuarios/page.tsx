"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Users,
  UserCheck,
  Clock,
  Shield,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  UserX,
  RefreshCw,
} from "lucide-react";
import { HeaderInstitucional } from "@/components/HeaderInstitucional";
import { usePncpTheme } from "@/components/usePncpTheme";

const ADMIN_PRINCIPAL_EMAIL = "sergiodantastorres@gmail.com";

interface UsuarioItem {
  id: number;
  email: string;
  nome: string;
  perfil: "admin" | "consulta";
  ativo: boolean;
  ultimo_login: string | null;
  criado_em: string;
}

interface UsuarioAutenticado {
  id: number;
  email: string;
  nome: string;
  perfil: "admin" | "consulta";
  ativo: boolean;
}

export default function UsuariosPage() {
  const router = useRouter();
  const { darkMode, toggleDarkMode } = usePncpTheme();

  const [currentUser, setCurrentUser] = useState<UsuarioAutenticado | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [acessoRestrito, setAcessoRestrito] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  const [termoBusca, setTermoBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<
    "todos" | "pendentes" | "ativos"
  >("todos");
  const [feedback, setFeedback] = useState<{
    tipo: "sucesso" | "erro";
    mensagem: string;
  } | null>(null);

  const carregarDados = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const meRes = await fetch("/api/auth/me");
      if (!meRes.ok) {
        if (meRes.status === 401) {
          router.push("/login?redirect=/usuarios");
          return;
        }
        setAcessoRestrito(true);
        setLoading(false);
        return;
      }
      const meData = await meRes.json();
      if (!meData.autenticado || !meData.usuario) {
        router.push("/login?redirect=/usuarios");
        return;
      }

      setCurrentUser(meData.usuario);

      if (meData.usuario.perfil !== "admin") {
        setAcessoRestrito(true);
        setLoading(false);
        return;
      }

      const usuariosRes = await fetch("/api/usuarios");
      if (!usuariosRes.ok) {
        if (usuariosRes.status === 403) {
          setAcessoRestrito(true);
        } else {
          setFeedback({
            tipo: "erro",
            mensagem: "Falha ao carregar a lista de usuários.",
          });
        }
        setLoading(false);
        return;
      }

      const usuariosData = await usuariosRes.json();
      setUsuarios(usuariosData.usuarios || []);
    } catch {
      setFeedback({
        tipo: "erro",
        mensagem: "Erro de comunicação com o servidor ao consultar usuários.",
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // continua para o redirecionamento
    }
    router.push("/login");
  };

  const handleToggleStatus = async (user: UsuarioItem) => {
    if (user.email.toLowerCase() === ADMIN_PRINCIPAL_EMAIL.toLowerCase()) {
      setFeedback({
        tipo: "erro",
        mensagem: "O Administrador Principal do sistema não pode ser desativado.",
      });
      return;
    }
    if (currentUser && user.id === currentUser.id) {
      setFeedback({
        tipo: "erro",
        mensagem: "Não é permitido alterar o status da própria conta logada.",
      });
      return;
    }

    setActionLoadingId(user.id);
    setFeedback(null);

    try {
      const res = await fetch(`/api/usuarios/${user.id}/toggle-status`, {
        method: "POST",
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          tipo: "erro",
          mensagem: data.error || "Não foi possível alterar o status do usuário.",
        });
        setActionLoadingId(null);
        return;
      }

      setUsuarios((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, ativo: data.usuario.ativo } : u))
      );

      const msgSucesso = data.foiAprovadoAgora
        ? `Acesso aprovado com sucesso para ${user.nome}! ${
            data.emailEnviado
              ? "E-mail oficial de notificação enviado ao usuário."
              : "Notificação registrada no sistema."
          }`
        : `Usuário ${user.nome} desativado com sucesso.`;

      setFeedback({ tipo: "sucesso", mensagem: msgSucesso });
    } catch {
      setFeedback({
        tipo: "erro",
        mensagem: "Erro ao processar a solicitação no servidor.",
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAlterarPerfil = async (user: UsuarioItem) => {
    if (user.email.toLowerCase() === ADMIN_PRINCIPAL_EMAIL.toLowerCase()) {
      setFeedback({
        tipo: "erro",
        mensagem: "O perfil do Administrador Principal não pode ser alterado.",
      });
      return;
    }
    if (currentUser && user.id === currentUser.id) {
      setFeedback({
        tipo: "erro",
        mensagem: "Não é permitido rebaixar o perfil da própria conta em sessão.",
      });
      return;
    }

    const novoPerfil: "admin" | "consulta" =
      user.perfil === "admin" ? "consulta" : "admin";

    setActionLoadingId(user.id);
    setFeedback(null);

    try {
      const res = await fetch(`/api/usuarios/${user.id}/alterar-perfil`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ novoPerfil }),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          tipo: "erro",
          mensagem: data.error || "Não foi possível alterar o perfil do usuário.",
        });
        setActionLoadingId(null);
        return;
      }

      setUsuarios((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, perfil: data.usuario.perfil } : u))
      );

      setFeedback({
        tipo: "sucesso",
        mensagem: `Perfil de ${user.nome} alterado para '${novoPerfil.toUpperCase()}' com sucesso.`,
      });
    } catch {
      setFeedback({
        tipo: "erro",
        mensagem: "Erro ao processar alteração de perfil no servidor.",
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const kpis = useMemo(() => {
    const total = usuarios.length;
    const ativos = usuarios.filter((u) => u.ativo).length;
    const pendentes = usuarios.filter((u) => !u.ativo).length;
    const admins = usuarios.filter((u) => u.perfil === "admin").length;
    return { total, ativos, pendentes, admins };
  }, [usuarios]);

  const usuariosFiltrados = useMemo(() => {
    return usuarios.filter((u) => {
      if (filtroStatus === "pendentes" && u.ativo) return false;
      if (filtroStatus === "ativos" && !u.ativo) return false;

      if (!termoBusca.trim()) return true;
      const termo = termoBusca.toLowerCase().trim();
      return (
        u.nome.toLowerCase().includes(termo) ||
        u.email.toLowerCase().includes(termo)
      );
    });
  }, [usuarios, filtroStatus, termoBusca]);

  const formatarData = (dataStr: string | null) => {
    if (!dataStr) return "Nunca";
    try {
      const d = new Date(dataStr);
      if (isNaN(d.getTime())) return "Data inválida";
      return d.toLocaleString("pt-BR", {
        timeZone: "America/Recife",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return String(dataStr);
    }
  };

  return (
    <div className="min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      <HeaderInstitucional
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        activeRoute="/usuarios"
        usuarioLogado={currentUser}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
        {/* Compact Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-sky-700 dark:text-sky-400">
              Controle de Acesso RBAC
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-0.5">
              Gestão de Usuários e Perfis
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Aprovação prévia de cadastros, controle de perfis de auditoria e segurança
            </p>
          </div>

          {!loading && !acessoRestrito && (
            <button
              type="button"
              onClick={carregarDados}
              className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold self-start sm:self-auto"
              title="Recarregar lista"
            >
              <RefreshCw className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Atualizar</span>
            </button>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="glass-panel rounded-3xl flex flex-col items-center justify-center py-20 text-slate-500 dark:text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-sky-600 dark:text-sky-400 mb-3" />
            <p className="text-sm">Carregando painel de usuários e permissões...</p>
          </div>
        )}

        {/* Barreira de Acesso Restrito (Não Admin) */}
        {!loading && acessoRestrito && (
          <div
            role="alert"
            className="p-6 rounded-3xl glass-panel border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200 space-y-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-lg font-bold">
                  Acesso Restrito ao Painel Administrativo
                </h2>
                <p className="text-sm mt-1 text-amber-800 dark:text-amber-300">
                  O painel de gestão de usuários é restrito exclusivamente a administradores do sistema. O seu usuário atual está autenticado com o perfil de{" "}
                  <strong>
                    {currentUser?.perfil ? currentUser.perfil.toUpperCase() : "CONSULTA"}
                  </strong>
                  .
                </p>
                <p className="text-xs mt-2 text-amber-700 dark:text-amber-400">
                  Para solicitar elevação de privilégios, contate o administrador principal em{" "}
                  <code className="font-mono bg-amber-500/15 px-1.5 py-0.5 rounded">
                    {ADMIN_PRINCIPAL_EMAIL}
                  </code>
                  .
                </p>
              </div>
            </div>
            <div className="pt-2">
              <Link
                href="/"
                className="btn-ocean-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold"
              >
                Retornar à Pesquisa de Preços
              </Link>
            </div>
          </div>
        )}

        {/* Admin Content */}
        {!loading && !acessoRestrito && (
          <>
            {feedback && (
              <div
                role="alert"
                aria-live="polite"
                className={`p-4 rounded-2xl glass-panel flex items-start justify-between gap-3 transition-all ${
                  feedback.tipo === "sucesso"
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
                    : "bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {feedback.tipo === "sucesso" ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                  <span className="text-sm font-medium">{feedback.mensagem}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="text-xs underline hover:no-underline font-semibold"
                >
                  Fechar
                </button>
              </div>
            )}

            {/* Liquid Glass KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total de Usuários
                  </p>
                  <p className="text-2xl font-extrabold font-heading text-slate-900 dark:text-white mt-1 tabular-nums">
                    {kpis.total}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-500/12 border border-sky-500/20 flex items-center justify-center text-sky-700 dark:text-sky-300">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Ativos
                  </p>
                  <p className="text-2xl font-extrabold font-heading text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                    {kpis.ativos}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <UserCheck className="w-5 h-5" />
                </div>
              </div>

              <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Aguardando Aprovação
                  </p>
                  <p className="text-2xl font-extrabold font-heading text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                    {kpis.pendentes}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-500/12 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Administradores
                  </p>
                  <p className="text-2xl font-extrabold font-heading text-cyan-700 dark:text-cyan-300 mt-1 tabular-nums">
                    {kpis.admins}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-cyan-500/12 border border-cyan-500/20 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
                  <Shield className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="glass-panel p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por nome ou e-mail..."
                  value={termoBusca}
                  onChange={(e) => setTermoBusca(e.target.value)}
                  className="input-glass w-full pl-9 pr-4 py-2 rounded-xl text-sm placeholder-slate-400"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-slate-900/[0.04] dark:bg-white/[0.04] p-1 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setFiltroStatus("todos")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    filtroStatus === "todos"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-glass-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  }`}
                >
                  Todos ({kpis.total})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroStatus("pendentes")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    filtroStatus === "pendentes"
                      ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:text-amber-700"
                  }`}
                >
                  Pendentes ({kpis.pendentes})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroStatus("ativos")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    filtroStatus === "ativos"
                      ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:text-emerald-700"
                  }`}
                >
                  Ativos ({kpis.ativos})
                </button>
              </div>
            </div>

            {/* Users Table */}
            <div className="glass-panel rounded-3xl overflow-hidden shadow-glass-md">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-900/[0.03] dark:bg-white/[0.03] text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider border-b border-slate-900/[0.08] dark:border-white/[0.08]">
                    <tr>
                      <th scope="col" className="px-6 py-3.5">
                        Nome / Identificação
                      </th>
                      <th scope="col" className="px-6 py-3.5">
                        E-mail
                      </th>
                      <th scope="col" className="px-6 py-3.5">
                        Perfil
                      </th>
                      <th scope="col" className="px-6 py-3.5">
                        Status
                      </th>
                      <th scope="col" className="px-6 py-3.5">
                        Cadastro / Último Acesso (Recife)
                      </th>
                      <th scope="col" className="px-6 py-3.5 text-right">
                        Ações de Gestão
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                    {usuariosFiltrados.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-12 text-center text-slate-500 dark:text-slate-400"
                        >
                          Nenhum usuário encontrado com os filtros aplicados.
                        </td>
                      </tr>
                    ) : (
                      usuariosFiltrados.map((u) => {
                        const isAdminPrincipal =
                          u.email.toLowerCase() === ADMIN_PRINCIPAL_EMAIL.toLowerCase();
                        const isSelf = currentUser?.id === u.id;
                        const isActionDisabled = isAdminPrincipal || isSelf;

                        return (
                          <tr
                            key={u.id}
                            className="hover:bg-sky-500/[0.045] transition-colors"
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0b4a75] via-[#0369a1] to-[#0891b2] text-white flex items-center justify-center font-bold text-xs uppercase shadow-sm shrink-0">
                                  {u.nome
                                    .split(" ")
                                    .map((p) => p[0])
                                    .slice(0, 2)
                                    .join("")}
                                </div>
                                <div>
                                  <div className="font-semibold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                                    <span>{u.nome}</span>
                                    {isSelf && (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-500/25">
                                        Você
                                      </span>
                                    )}
                                    {isAdminPrincipal && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/25">
                                        <Award className="w-2.5 h-2.5" />
                                        Admin Principal
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                                {u.email}
                              </span>
                            </td>

                            <td className="px-6 py-4">
                              {u.perfil === "admin" ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-500/12 text-sky-800 dark:text-sky-200 border border-sky-500/25">
                                  <Shield className="w-3 h-3" />
                                  Admin
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/20">
                                  <Users className="w-3 h-3" />
                                  Consulta
                                </span>
                              )}
                            </td>

                            <td className="px-6 py-4">
                              {u.ativo ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                  Ativo
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                                  <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                                  </span>
                                  Aguardando Aprovação
                                </span>
                              )}
                            </td>

                            <td className="px-6 py-4 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                              <div>
                                <span className="font-sans font-medium text-slate-700 dark:text-slate-300">
                                  Criado:
                                </span>{" "}
                                {formatarData(u.criado_em)}
                              </div>
                              <div className="mt-0.5">
                                <span className="font-sans font-medium text-slate-700 dark:text-slate-300">
                                  Último Login:
                                </span>{" "}
                                {formatarData(u.ultimo_login)}
                              </div>
                            </td>

                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                {u.ativo ? (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(u)}
                                    disabled={isActionDisabled || actionLoadingId === u.id}
                                    title={
                                      isActionDisabled
                                        ? "Conta protegida contra desativação"
                                        : "Desativar acesso deste usuário"
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                                      isActionDisabled
                                        ? "opacity-40 cursor-not-allowed bg-slate-500/10 text-slate-400"
                                        : "bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25"
                                    }`}
                                  >
                                    {actionLoadingId === u.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <UserX className="w-3.5 h-3.5" />
                                    )}
                                    <span>Desativar</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(u)}
                                    disabled={isActionDisabled || actionLoadingId === u.id}
                                    title={
                                      isActionDisabled
                                        ? "Conta protegida"
                                        : "Aprovar acesso e notificar usuário por e-mail"
                                    }
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm transition-colors ${
                                      isActionDisabled
                                        ? "opacity-40 cursor-not-allowed bg-slate-500/10 text-slate-400"
                                        : "bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 text-white"
                                    }`}
                                  >
                                    {actionLoadingId === u.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    )}
                                    <span>Aprovar Acesso</span>
                                  </button>
                                )}

                                {u.perfil === "admin" ? (
                                  <button
                                    type="button"
                                    onClick={() => handleAlterarPerfil(u)}
                                    disabled={isActionDisabled || actionLoadingId === u.id}
                                    title={
                                      isActionDisabled
                                        ? "Perfil do administrador protegido"
                                        : "Alterar perfil para Consulta"
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                                      isActionDisabled
                                        ? "opacity-40 cursor-not-allowed bg-slate-500/10 text-slate-400"
                                        : "btn-glass"
                                    }`}
                                  >
                                    <Users className="w-3.5 h-3.5" />
                                    <span>Tornar Consulta</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleAlterarPerfil(u)}
                                    disabled={isActionDisabled || actionLoadingId === u.id}
                                    title={
                                      isActionDisabled
                                        ? "Perfil protegido"
                                        : "Promover usuário para Administrador"
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                                      isActionDisabled
                                        ? "opacity-40 cursor-not-allowed bg-slate-500/10 text-slate-400"
                                        : "bg-sky-500/10 hover:bg-sky-500/20 text-sky-800 dark:text-sky-200 border border-sky-500/25"
                                    }`}
                                  >
                                    <Shield className="w-3.5 h-3.5" />
                                    <span>Tornar Admin</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
