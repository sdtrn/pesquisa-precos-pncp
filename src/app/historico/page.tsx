"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Award,
  Users,
  Clock,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  FileText,
  Activity,
  Eye,
  X,
} from "lucide-react";
import { HeaderInstitucional } from "@/components/HeaderInstitucional";
import { usePncpTheme } from "@/components/usePncpTheme";

const ADMIN_PRINCIPAL_EMAIL = "sergiodantastorres@gmail.com";

interface RegistroAuditoriaPncpItem {
  id: number;
  usuario_id: number | null;
  usuario_nome: string | null;
  usuario_email: string | null;
  usuario_perfil: string | null;
  descricao_objeto: string;
  termos_busca: string | null;
  escopo_orgaos: string | null;
  regiao_ou_uf: string | null;
  apenas_municipios_bilionarios: boolean | null;
  status_ata: string | null;
  tipo_data: string | null;
  periodo_pesquisa: string | null;
  criterio_classificacao: string | null;
  modo_normalizacao: string | null;
  total_atas_varridas: number;
  total_encontrados: number;
  total_selecionados: number;
  total_descartados: number;
  media_estimada: number | null;
  unidade_referencia: string | null;
  duracao_segundos: number | null;
  ip_origem: string | null;
  user_agent: string | null;
  status: string;
  erro_mensagem: string | null;
  executado_em: string;
}

interface RegistroAcessoPncpItem {
  id: number;
  usuario_id: number | null;
  email_informado: string;
  usuario_nome: string | null;
  evento: string;
  ip_origem: string | null;
  user_agent: string | null;
  detalhes: string | null;
  ocorrido_em: string;
}

interface ResumoHistorico {
  totalConsultas: number;
  consultasSucesso: number;
  consultasErro: number;
  totalAcessos: number;
  usuariosUnicosConsultando: number;
}

interface UsuarioAutenticado {
  id: number;
  email: string;
  nome: string;
  perfil: "admin" | "consulta";
  ativo: boolean;
}

export default function HistoricoPage() {
  const router = useRouter();
  const { darkMode, toggleDarkMode } = usePncpTheme();

  const [currentUser, setCurrentUser] = useState<UsuarioAutenticado | null>(null);
  const [loading, setLoading] = useState(true);
  const [acessoRestrito, setAcessoRestrito] = useState(false);

  const [consultas, setConsultas] = useState<RegistroAuditoriaPncpItem[]>([]);
  const [acessos, setAcessos] = useState<RegistroAcessoPncpItem[]>([]);
  const [resumo, setResumo] = useState<ResumoHistorico>({
    totalConsultas: 0,
    consultasSucesso: 0,
    consultasErro: 0,
    totalAcessos: 0,
    usuariosUnicosConsultando: 0,
  });

  const [abaAtiva, setAbaAtiva] = useState<"consultas" | "acessos">("consultas");
  const [termoBuscaConsultas, setTermoBuscaConsultas] = useState("");
  const [filtroStatusConsultas, setFiltroStatusConsultas] = useState<
    "todos" | "sucesso" | "erro"
  >("todos");
  const [termoBuscaAcessos, setTermoBuscaAcessos] = useState("");
  const [filtroEventoAcessos, setFiltroEventoAcessos] = useState("TODOS");
  const [selectedConsulta, setSelectedConsulta] =
    useState<RegistroAuditoriaPncpItem | null>(null);

  const carregarHistorico = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await fetch("/api/auth/me");
      if (!meRes.ok) {
        if (meRes.status === 401) {
          router.push("/login?redirect=/historico");
          return;
        }
        setAcessoRestrito(true);
        setLoading(false);
        return;
      }

      const meData = await meRes.json();
      if (!meData.autenticado || !meData.usuario) {
        router.push("/login?redirect=/historico");
        return;
      }

      setCurrentUser(meData.usuario);

      if (meData.usuario.perfil !== "admin") {
        setAcessoRestrito(true);
        setLoading(false);
        return;
      }

      const histRes = await fetch("/api/historico");
      if (!histRes.ok) {
        if (histRes.status === 403) {
          setAcessoRestrito(true);
        }
        setLoading(false);
        return;
      }

      const histData = await histRes.json();
      setConsultas(histData.consultas || []);
      setAcessos(histData.acessos || []);
      if (histData.resumo) {
        setResumo(histData.resumo);
      }
    } catch {
      setAcessoRestrito(true);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    carregarHistorico();
  }, [carregarHistorico]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedConsulta(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // continua para o redirecionamento
    }
    router.push("/login");
  };

  const formatarDataRecife = (dataStr: string | null | undefined) => {
    if (!dataStr) return "N/D";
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
        second: "2-digit",
      });
    } catch {
      return String(dataStr);
    }
  };

  const formatarMoeda = (valor: number | null | undefined) => {
    if (valor === null || valor === undefined || isNaN(valor)) return "N/D";
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(valor);
  };

  const consultasFiltradas = useMemo(() => {
    return consultas.filter((c) => {
      if (filtroStatusConsultas === "sucesso" && c.status !== "sucesso")
        return false;
      if (filtroStatusConsultas === "erro" && c.status === "sucesso")
        return false;

      if (!termoBuscaConsultas.trim()) return true;
      const t = termoBuscaConsultas.toLowerCase().trim();
      return (
        c.descricao_objeto.toLowerCase().includes(t) ||
        (c.termos_busca && c.termos_busca.toLowerCase().includes(t)) ||
        (c.usuario_nome && c.usuario_nome.toLowerCase().includes(t)) ||
        (c.usuario_email && c.usuario_email.toLowerCase().includes(t)) ||
        (c.regiao_ou_uf && c.regiao_ou_uf.toLowerCase().includes(t)) ||
        (c.escopo_orgaos && c.escopo_orgaos.toLowerCase().includes(t))
      );
    });
  }, [consultas, filtroStatusConsultas, termoBuscaConsultas]);

  const acessosFiltrados = useMemo(() => {
    return acessos.filter((a) => {
      if (filtroEventoAcessos !== "TODOS" && a.evento !== filtroEventoAcessos) {
        return false;
      }

      if (!termoBuscaAcessos.trim()) return true;
      const t = termoBuscaAcessos.toLowerCase().trim();
      return (
        a.email_informado.toLowerCase().includes(t) ||
        (a.usuario_nome && a.usuario_nome.toLowerCase().includes(t)) ||
        a.evento.toLowerCase().includes(t) ||
        (a.detalhes && a.detalhes.toLowerCase().includes(t)) ||
        (a.ip_origem && a.ip_origem.toLowerCase().includes(t))
      );
    });
  }, [acessos, filtroEventoAcessos, termoBuscaAcessos]);

  const renderBadgeEvento = (evento: string) => {
    switch (evento) {
      case "LOGIN_SUCESSO":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25">
            LOGIN_SUCESSO
          </span>
        );
      case "LOGIN_PENDENTE":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25">
            LOGIN_PENDENTE
          </span>
        );
      case "LOGIN_FALHA":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-800 dark:text-rose-300 border border-rose-500/25">
            LOGIN_FALHA
          </span>
        );
      case "CADASTRO_SOLICITADO":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/10 text-sky-800 dark:text-sky-300 border border-sky-500/25">
            CADASTRO_SOLICITADO
          </span>
        );
      case "USUARIO_APROVADO":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-500/10 text-teal-800 dark:text-teal-300 border border-teal-500/25">
            USUARIO_APROVADO
          </span>
        );
      case "USUARIO_DESATIVADO":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-orange-500/10 text-orange-800 dark:text-orange-300 border border-orange-500/25">
            USUARIO_DESATIVADO
          </span>
        );
      case "LOGOUT":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/20">
            LOGOUT
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-500/10 text-slate-700 dark:text-slate-300">
            {evento}
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      <HeaderInstitucional
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        activeRoute="/historico"
        usuarioLogado={currentUser}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
        {/* Compact Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-sky-700 dark:text-sky-400">
              Governança & Auditoria
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-0.5">
              Histórico de Auditoria Geral
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Rastreabilidade de pesquisas de preços, logs de autenticação e dossiês técnicos
            </p>
          </div>

          {!loading && !acessoRestrito && (
            <button
              type="button"
              onClick={carregarHistorico}
              className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold self-start sm:self-auto"
              title="Atualizar dados de auditoria"
            >
              <RefreshCw className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Atualizar</span>
            </button>
          )}
        </div>

        {/* Loading Spinner */}
        {loading && (
          <div className="glass-panel rounded-3xl flex flex-col items-center justify-center py-20 text-slate-500 dark:text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-sky-600 dark:text-sky-400 mb-3" />
            <p className="text-sm">Carregando registros de auditoria e segurança...</p>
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
                  Acesso Restrito ao Painel de Auditoria
                </h2>
                <p className="text-sm mt-1 text-amber-800 dark:text-amber-300">
                  O painel de histórico geral de auditoria e registros de acesso é restrito exclusivamente a administradores. Seu perfil atual é{" "}
                  <strong>
                    {currentUser?.perfil ? currentUser.perfil.toUpperCase() : "CONSULTA"}
                  </strong>
                  .
                </p>
                <p className="text-xs mt-2 text-amber-700 dark:text-amber-400">
                  Para visualizar seu próprio histórico individual de pesquisas, utilize o botão na tela inicial ou contate o administrador principal em{" "}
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
            {/* Liquid Glass KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total de Consultas
                  </p>
                  <p className="text-2xl font-extrabold font-heading text-slate-900 dark:text-white mt-1 tabular-nums">
                    {resumo.totalConsultas}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-500/12 border border-sky-500/20 flex items-center justify-center text-sky-700 dark:text-sky-300">
                  <Activity className="w-5 h-5" />
                </div>
              </div>

              <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Consultas com Sucesso
                  </p>
                  <p className="text-2xl font-extrabold font-heading text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                    {resumo.consultasSucesso}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Usuários Distintos
                  </p>
                  <p className="text-2xl font-extrabold font-heading text-cyan-700 dark:text-cyan-300 mt-1 tabular-nums">
                    {resumo.usuariosUnicosConsultando}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-cyan-500/12 border border-cyan-500/20 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              <div className="glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Registros de Acesso
                  </p>
                  <p className="text-2xl font-extrabold font-heading text-sky-700 dark:text-sky-300 mt-1 tabular-nums">
                    {resumo.totalAcessos}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-500/12 border border-sky-500/20 flex items-center justify-center text-sky-700 dark:text-sky-300">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Navigation Tabs Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center gap-1.5 p-1 rounded-2xl glass-panel">
                <button
                  type="button"
                  onClick={() => setAbaAtiva("consultas")}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all ${
                    abaAtiva === "consultas"
                      ? "bg-gradient-to-r from-[#0b4a75] via-[#0369a1] to-[#0891b2] text-white shadow-ocean-glow"
                      : "text-slate-600 dark:text-slate-300 hover:bg-sky-500/10"
                  }`}
                >
                  <Activity className="w-4 h-4" />
                  <span>Consultas Realizadas ({consultas.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAbaAtiva("acessos")}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all ${
                    abaAtiva === "acessos"
                      ? "bg-gradient-to-r from-[#0b4a75] via-[#0369a1] to-[#0891b2] text-white shadow-ocean-glow"
                      : "text-slate-600 dark:text-slate-300 hover:bg-sky-500/10"
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Acessos & Logins ({acessos.length})</span>
                </button>
              </div>
            </div>

            {/* ABA 1: CONSULTAS REALIZADAS */}
            {abaAtiva === "consultas" && (
              <div className="space-y-4">
                <div className="glass-panel p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Filtrar por objeto, termos, solicitante, e-mail ou UF..."
                      value={termoBuscaConsultas}
                      onChange={(e) => setTermoBuscaConsultas(e.target.value)}
                      className="input-glass w-full pl-9 pr-4 py-2 rounded-xl text-sm placeholder-slate-400"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 bg-slate-900/[0.04] dark:bg-white/[0.04] p-1 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setFiltroStatusConsultas("todos")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        filtroStatusConsultas === "todos"
                          ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-glass-sm"
                          : "text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      Todos ({consultas.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroStatusConsultas("sucesso")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        filtroStatusConsultas === "sucesso"
                          ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 font-semibold"
                          : "text-slate-600 dark:text-slate-400 hover:text-emerald-700"
                      }`}
                    >
                      Sucesso ({resumo.consultasSucesso})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroStatusConsultas("erro")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        filtroStatusConsultas === "erro"
                          ? "bg-rose-500/15 text-rose-800 dark:text-rose-200 font-semibold"
                          : "text-slate-600 dark:text-slate-400 hover:text-rose-700"
                      }`}
                    >
                      Erro ({resumo.consultasErro})
                    </button>
                  </div>
                </div>

                {/* Consultas Table */}
                <div className="glass-panel rounded-3xl overflow-hidden shadow-glass-md">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-900/[0.03] dark:bg-white/[0.03] text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider border-b border-slate-900/[0.08] dark:border-white/[0.08]">
                        <tr>
                          <th scope="col" className="px-5 py-3.5">
                            Data / Horário (Recife) & Duração
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            Solicitante
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            Objeto Consultado & Termos
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            Escopo & Parâmetros
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            Resultados & Média
                          </th>
                          <th scope="col" className="px-5 py-3.5 text-right">
                            Status & Detalhes
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                        {consultasFiltradas.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-6 py-12 text-center text-slate-500 dark:text-slate-400"
                            >
                              Nenhum registro de consulta encontrado.
                            </td>
                          </tr>
                        ) : (
                          consultasFiltradas.map((c) => (
                            <tr
                              key={c.id}
                              className="hover:bg-sky-500/[0.045] transition-colors"
                            >
                              <td className="px-5 py-4 whitespace-nowrap">
                                <div className="font-semibold text-slate-900 dark:text-white text-xs font-mono tabular-nums">
                                  {formatarDataRecife(c.executado_em)}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1 font-mono tabular-nums">
                                  <Clock className="w-3 h-3 text-sky-600 dark:text-cyan-400" />
                                  <span>
                                    {c.duracao_segundos !== null
                                      ? `${c.duracao_segundos}s`
                                      : "N/D"}
                                  </span>
                                </div>
                              </td>

                              <td className="px-5 py-4">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0b4a75] to-[#0891b2] text-white flex items-center justify-center font-bold text-xs uppercase shrink-0">
                                    {(c.usuario_nome || "U")
                                      .split(" ")
                                      .map((p) => p[0])
                                      .slice(0, 2)
                                      .join("")}
                                  </div>
                                  <div>
                                    <div className="font-medium text-xs text-slate-900 dark:text-white">
                                      {c.usuario_nome || "Anônimo"}
                                    </div>
                                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                      {c.usuario_email || "N/A"}
                                    </div>
                                    <div className="mt-0.5">
                                      {c.usuario_perfil === "admin" ? (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                                          Admin
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                                          Consulta
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td className="px-5 py-4 max-w-xs">
                                <p className="font-semibold text-xs text-slate-900 dark:text-white line-clamp-2">
                                  {c.descricao_objeto}
                                </p>
                                {c.termos_busca && (
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {c.termos_busca
                                      .split(",")
                                      .slice(0, 3)
                                      .map((termo, idx) => (
                                        <span
                                          key={idx}
                                          className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-slate-300"
                                        >
                                          {termo.trim()}
                                        </span>
                                      ))}
                                  </div>
                                )}
                              </td>

                              <td className="px-5 py-4 text-xs text-slate-600 dark:text-slate-400">
                                <div className="font-medium text-slate-800 dark:text-slate-200">
                                  {c.escopo_orgaos || "Todos os Órgãos"}{" "}
                                  {c.regiao_ou_uf && `(${c.regiao_ou_uf})`}
                                </div>
                                {c.apenas_municipios_bilionarios && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/20 mt-1">
                                    Municípios ≥ R$ 1 Bi
                                  </span>
                                )}
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {c.periodo_pesquisa || "1 ano"} •{" "}
                                  {c.criterio_classificacao || "Menor Preço"}
                                </div>
                              </td>

                              <td className="px-5 py-4 text-xs">
                                <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                                  {formatarMoeda(c.media_estimada)}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  Encontrados: {c.total_encontrados} • Válidos:{" "}
                                  {c.total_selecionados} • Descartados:{" "}
                                  {c.total_descartados}
                                </div>
                              </td>

                              <td className="px-5 py-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-2">
                                  {c.status === "sucesso" ? (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25">
                                      Sucesso
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-800 dark:text-rose-300 border border-rose-500/25">
                                      Erro
                                    </span>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => setSelectedConsulta(c)}
                                    className="btn-ocean-primary inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Detalhes</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ABA 2: ACESSOS & LOGINS */}
            {abaAtiva === "acessos" && (
              <div className="space-y-4">
                <div className="glass-panel p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Filtrar por e-mail informado, nome, IP ou detalhes..."
                      value={termoBuscaAcessos}
                      onChange={(e) => setTermoBuscaAcessos(e.target.value)}
                      className="input-glass w-full pl-9 pr-4 py-2 rounded-xl text-sm placeholder-slate-400"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      Evento:
                    </span>
                    <select
                      value={filtroEventoAcessos}
                      onChange={(e) => setFiltroEventoAcessos(e.target.value)}
                      className="input-glass py-1.5 px-3 rounded-xl text-xs font-medium"
                    >
                      <option value="TODOS">Todos os Eventos</option>
                      <option value="LOGIN_SUCESSO">LOGIN_SUCESSO</option>
                      <option value="LOGIN_PENDENTE">LOGIN_PENDENTE</option>
                      <option value="LOGIN_FALHA">LOGIN_FALHA</option>
                      <option value="CADASTRO_SOLICITADO">
                        CADASTRO_SOLICITADO
                      </option>
                      <option value="USUARIO_APROVADO">USUARIO_APROVADO</option>
                      <option value="USUARIO_DESATIVADO">
                        USUARIO_DESATIVADO
                      </option>
                      <option value="LOGOUT">LOGOUT</option>
                    </select>
                  </div>
                </div>

                <div className="glass-panel rounded-3xl overflow-hidden shadow-glass-md">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-900/[0.03] dark:bg-white/[0.03] text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider border-b border-slate-900/[0.08] dark:border-white/[0.08]">
                        <tr>
                          <th scope="col" className="px-5 py-3.5">
                            Data / Horário (Recife)
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            Usuário / E-mail Informado
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            Evento
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            Detalhes
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            IP de Origem
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            Navegador / User-Agent
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                        {acessosFiltrados.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-6 py-12 text-center text-slate-500 dark:text-slate-400"
                            >
                              Nenhum registro de acesso ou evento encontrado.
                            </td>
                          </tr>
                        ) : (
                          acessosFiltrados.map((a) => (
                            <tr
                              key={a.id}
                              className="hover:bg-sky-500/[0.045] transition-colors"
                            >
                              <td className="px-5 py-3.5 whitespace-nowrap text-xs font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                                {formatarDataRecife(a.ocorrido_em)}
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="font-semibold text-xs text-slate-900 dark:text-white">
                                  {a.usuario_nome || "Identificação Direta"}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                  {a.email_informado}
                                </div>
                              </td>
                              <td className="px-5 py-3.5 whitespace-nowrap">
                                {renderBadgeEvento(a.evento)}
                              </td>
                              <td className="px-5 py-3.5 text-xs text-slate-700 dark:text-slate-300 max-w-xs">
                                {a.detalhes || "—"}
                              </td>
                              <td className="px-5 py-3.5 whitespace-nowrap">
                                <span className="font-mono text-xs text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-lg bg-slate-900/[0.04] dark:bg-white/[0.06]">
                                  {a.ip_origem || "—"}
                                </span>
                              </td>
                              <td
                                className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate"
                                title={a.user_agent || ""}
                              >
                                {a.user_agent || "—"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* MODAL INTERATIVO: DOSSIÊ TÉCNICO DE AUDITORIA */}
      {selectedConsulta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dossie-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-slate-950/65 backdrop-blur-md"
          onClick={() => setSelectedConsulta(null)}
        >
          <div
            className="glass-panel-strong w-full max-w-3xl rounded-3xl shadow-glass-lg p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0b4a75] to-[#0891b2] text-white flex items-center justify-center shadow-ocean-glow">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="dossie-modal-title"
                    className="font-heading text-lg sm:text-xl font-bold text-slate-900 dark:text-white"
                  >
                    Dossiê Técnico de Auditoria
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Protocolo de Rastreabilidade #{selectedConsulta.id} • Executado em{" "}
                    {formatarDataRecife(selectedConsulta.executado_em)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedConsulta(null)}
                aria-label="Fechar modal"
                className="btn-glass p-1.5 rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedConsulta.erro_mensagem && (
              <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-900 dark:text-rose-200 text-xs">
                <div className="flex items-center gap-2 font-semibold">
                  <XCircle className="w-4 h-4 text-rose-600" />
                  <span>Mensagem de Diagnóstico / Erro</span>
                </div>
                <p className="mt-1 font-mono">{selectedConsulta.erro_mensagem}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08]">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Solicitante da Consulta
                </span>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  {selectedConsulta.usuario_nome || "Usuário Anônimo"}
                </p>
                <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
                  {selectedConsulta.usuario_email || "N/A"}
                </p>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/20 mt-1.5">
                  Perfil:{" "}
                  {selectedConsulta.usuario_perfil
                    ? selectedConsulta.usuario_perfil.toUpperCase()
                    : "CONSULTA"}
                </span>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Segurança & Origem da Conexão
                </span>
                <p className="text-xs text-slate-800 dark:text-slate-200 mt-1">
                  <span className="font-semibold">IP de Origem:</span>{" "}
                  <code className="font-mono px-1.5 py-0.5 rounded-md bg-slate-900/[0.06] dark:bg-white/[0.08]">
                    {selectedConsulta.ip_origem || "127.0.0.1"}
                  </code>
                </p>
                <p className="text-xs text-slate-800 dark:text-slate-200 mt-1">
                  <span className="font-semibold">Duração:</span>{" "}
                  <code className="font-mono font-semibold text-sky-700 dark:text-cyan-300">
                    {selectedConsulta.duracao_segundos !== null
                      ? `${selectedConsulta.duracao_segundos}s`
                      : "N/D"}
                  </code>
                </p>
                <p
                  className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate"
                  title={selectedConsulta.user_agent || ""}
                >
                  <span className="font-semibold">Navegador:</span>{" "}
                  {selectedConsulta.user_agent || "N/D"}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Parâmetros e Critérios de Busca
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-white/70 dark:bg-white/[0.03]">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">
                    Objeto Consultado:
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedConsulta.descricao_objeto}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-white/70 dark:bg-white/[0.03]">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">
                    Termos de Busca:
                  </span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedConsulta.termos_busca || "Nenhum termo restritivo"}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-white/70 dark:bg-white/[0.03]">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">
                    Escopo de Órgãos & UF:
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedConsulta.escopo_orgaos || "Todos"} • Região/UF:{" "}
                    {selectedConsulta.regiao_ou_uf || "Nacional"}
                  </p>
                  {selectedConsulta.apenas_municipios_bilionarios && (
                    <span className="inline-block mt-1 text-[10px] font-bold text-sky-700 dark:text-cyan-300">
                      Apenas 177 Municípios (≥ R$ 1 Bi)
                    </span>
                  )}
                </div>

                <div className="p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-white/70 dark:bg-white/[0.03]">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">
                    Período e Classificação:
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    Período: {selectedConsulta.periodo_pesquisa || "1 ano"} • Critério:{" "}
                    {selectedConsulta.criterio_classificacao || "Menor Preço"}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-white/70 dark:bg-white/[0.03]">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">
                    Status da Ata & Tipo de Data:
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    Status: {selectedConsulta.status_ata || "Vigentes"} • Data:{" "}
                    {selectedConsulta.tipo_data || "dataPublicacaoPncp"}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-white/70 dark:bg-white/[0.03]">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">
                    Normalização & Unidade:
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    Modo: {selectedConsulta.modo_normalizacao || "Padrão"} • Unidade:{" "}
                    {selectedConsulta.unidade_referencia || "Automática"}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Estatísticas de Processamento & Saneamento
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08]">
                  <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">
                    Atas Varridas
                  </span>
                  <p className="text-lg font-bold font-heading text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {selectedConsulta.total_atas_varridas}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/20">
                  <span className="text-[10px] uppercase font-bold text-sky-700 dark:text-sky-300">
                    Itens Encontrados
                  </span>
                  <p className="text-lg font-bold font-heading text-sky-800 dark:text-sky-200 mt-0.5 tabular-nums">
                    {selectedConsulta.total_encontrados}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-300">
                    Itens Válidos
                  </span>
                  <p className="text-lg font-bold font-heading text-emerald-800 dark:text-emerald-200 mt-0.5 tabular-nums">
                    {selectedConsulta.total_selecionados}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-300">
                    Descartados (IQR/R1-R7)
                  </span>
                  <p className="text-lg font-bold font-heading text-amber-800 dark:text-amber-200 mt-0.5 tabular-nums">
                    {selectedConsulta.total_descartados}
                  </p>
                </div>
              </div>
            </div>

            <div className="glass-hero p-5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-wider text-sky-200 font-semibold">
                  Média Estimada Homologada (Todos os Válidos)
                </span>
                <p className="text-2xl font-extrabold font-mono mt-0.5 text-cyan-200 tabular-nums">
                  {formatarMoeda(selectedConsulta.media_estimada)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedConsulta(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white text-slate-900 hover:bg-sky-50 transition-colors shadow-sm"
              >
                Fechar Dossiê
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
