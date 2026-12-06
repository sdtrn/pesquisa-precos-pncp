"use client";

import React, { useState, useMemo } from "react";
import {
  Globe2,
  MapPin,
  Landmark,
  Info,
  Search,
  X,
  CheckCircle2,
  Building2,
} from "lucide-react";
import {
  OPCOES_ESCOPO,
  UFS_BRASIL,
  REGIOES_BRASIL,
  ESCOPO_TODOS,
  ESCOPO_POR_REGIAO,
  ESCOPO_PE_RECIFE,
} from "@/data/constants";
import municipiosData from "@/data/municipios-bilionarios.json";
import { HelpTooltip } from "@/components/HelpTooltip";

interface ScopeSelectorBannerProps {
  escopo: string;
  onChangeEscopo: (escopo: string) => void;
  regiaoFiltro: string;
  onChangeRegiaoFiltro: (regiao: string) => void;
  apenasMunicipiosBilionarios: boolean;
  onChangeApenasMunicipiosBilionarios: (val: boolean) => void;
  showMunicipiosModal: boolean;
  onCloseMunicipiosModal: () => void;
  onOpenMunicipiosModal: () => void;
}

const SCOPE_META: Record<
  string,
  {
    icon: React.ComponentType<{ className?: string }>;
    shortBadge: string;
    subtitle: string;
    explanation: string;
  }
> = {
  [ESCOPO_TODOS]: {
    icon: Globe2,
    shortBadge: "Nacional · Todas as Esferas",
    subtitle: "União, 26 Estados, Distrito Federal e Municípios",
    explanation:
      "Abrange Atas de Registro de Preços da União (Federal), dos 26 Estados, do Distrito Federal e dos Municípios brasileiros, aplicando o critério municipal selecionado abaixo (por padrão: apenas os 177 municípios bilionários com orçamento ≥ R$ 1 bilhão, ou todos os municípios sem exceção).",
  },
  [ESCOPO_POR_REGIAO]: {
    icon: MapPin,
    shortBadge: "Recorte Regional · 5 Regiões",
    subtitle: "Órgãos sediados na Região geográfica selecionada",
    explanation:
      "Filtra Atas de Registro de Preços pertencentes exclusivamente aos Estados e Municípios sediados na Região escolhida (Nordeste, Norte, Centro-Oeste, Sudeste ou Sul), permitindo optar entre apenas os municípios bilionários (≥ R$ 1 bi) ou todos os municípios da região sem exceção.",
  },
  [ESCOPO_PE_RECIFE]: {
    icon: Landmark,
    shortBadge: "Executivo PE & Recife",
    subtitle: "Governo de Pernambuco e Prefeitura do Recife",
    explanation:
      "Filtra estritamente Atas de Registro de Preços do Poder Executivo do Estado de Pernambuco (esfera Estadual, poder Executivo, UF PE) e do Poder Executivo do Município do Recife (esfera Municipal, poder Executivo, IBGE 2611606 / RECIFE-PE).",
  },
};

export function ScopeSelectorBanner({
  escopo,
  onChangeEscopo,
  regiaoFiltro,
  onChangeRegiaoFiltro,
  apenasMunicipiosBilionarios,
  onChangeApenasMunicipiosBilionarios,
  showMunicipiosModal,
  onCloseMunicipiosModal,
  onOpenMunicipiosModal,
}: ScopeSelectorBannerProps) {
  const [searchMun, setSearchMun] = useState("");
  const [filterUfMun, setFilterUfMun] = useState("TODAS");

  const filteredMunicipios = useMemo(() => {
    const q = searchMun.trim().toLowerCase();
    return municipiosData.filter((m) => {
      if (filterUfMun !== "TODAS" && m.uf !== filterUfMun) return false;
      if (!q) return true;
      return (
        m.municipio.toLowerCase().includes(q) ||
        m.codigo_ibge.includes(q) ||
        m.uf.toLowerCase().includes(q) ||
        m.estado.toLowerCase().includes(q)
      );
    });
  }, [searchMun, filterUfMun]);

  const activeMeta = SCOPE_META[escopo] || SCOPE_META[ESCOPO_TODOS];
  const regiaoObj =
    REGIOES_BRASIL.find((r) => r.nome === regiaoFiltro) || REGIOES_BRASIL[0];

  const permiteEscolherRegraMunicipal =
    escopo === ESCOPO_TODOS || escopo === ESCOPO_POR_REGIAO;

  return (
    <section aria-label="Seleção de Escopo de Órgãos" className="mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#0b4a75] to-[#0891b2] text-white font-mono text-[11px] font-bold grid place-items-center shadow-sm">
            01
          </span>
          <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            Escopo Institucional de Órgãos (Regras R1, R2 e R7)
          </h2>
          <HelpTooltip
            title="Como funciona o Escopo Institucional de Órgãos?"
            summary="Escolha um dos 3 filtros de abrangência institucional para definir quais órgãos terão suas Atas aceitas na pesquisa:"
            options={[
              {
                label: "Todos os órgãos do Brasil (Padrão)",
                description:
                  "Abrange todos os órgãos de todas as esferas (União, Estados, DF e Municípios) em todo o território nacional. Permite escolher abaixo se aceita apenas os 177 municípios bilionários (≥ R$ 1 bi) ou todos os municípios sem exceção.",
              },
              {
                label: "ARPs por Região",
                description:
                  "Restringe a pesquisa aos órgãos sediados em uma das 5 regiões do Brasil (Nordeste, Norte, Centro-Oeste, Sudeste ou Sul), também com opção de filtrar apenas municípios bilionários ou todos os municípios da região.",
              },
              {
                label: "Governo de Pernambuco e Prefeitura do Recife",
                description:
                  "Aceita exclusivamente atas do Poder Executivo do Estado de Pernambuco e da Prefeitura do Recife (descartando Legislativo, Judiciário e outros municípios).",
              },
            ]}
          />
        </div>

        <button
          type="button"
          onClick={onOpenMunicipiosModal}
          className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline flex items-center gap-1.5"
        >
          <Info className="w-3.5 h-3.5" />
          Consultar tabela dos 177 municípios (≥ R$ 1 bi)
        </button>
      </div>

      {/* 3 Liquid Glass Scope Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {OPCOES_ESCOPO.map((item) => {
          const meta = SCOPE_META[item] || SCOPE_META[ESCOPO_TODOS];
          const Icon = meta.icon;
          const isSelected = escopo === item;

          return (
            <button
              key={item}
              type="button"
              onClick={() => onChangeEscopo(item)}
              className={`group text-left p-4 rounded-2xl border transition-all relative overflow-hidden ${
                isSelected
                  ? "bg-gradient-to-br from-[#071a2f] via-[#0b4a75] to-[#0e7490] text-white border-sky-400/50 shadow-ocean-glow ring-1 ring-sky-400/35"
                  : "glass-panel glass-panel-hover text-slate-800 dark:text-slate-100"
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2.5">
                <div
                  className={`p-2 rounded-xl border ${
                    isSelected
                      ? "bg-white/15 border-white/20 text-sky-200"
                      : "bg-sky-500/10 border-sky-500/15 text-sky-700 dark:text-sky-300"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span
                  className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    isSelected
                      ? "bg-cyan-400/20 text-cyan-100 border-cyan-300/30"
                      : "bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border-slate-900/[0.06] dark:border-white/10"
                  }`}
                >
                  {meta.shortBadge}
                </span>
              </div>

              <div className="font-heading font-bold text-sm leading-snug mb-1 flex items-center gap-1.5">
                <span>{item}</span>
                {isSelected && (
                  <CheckCircle2 className="w-4 h-4 text-cyan-300 shrink-0" />
                )}
              </div>
              <p
                className={`text-xs leading-relaxed ${
                  isSelected
                    ? "text-sky-100/85"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {meta.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* Dynamic Rule Banner + Region & Municipal Criterion Selectors */}
      <div className="mt-3.5 p-4 rounded-2xl glass-panel space-y-3.5">
        <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
          <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300 shrink-0">
            <Info className="w-4 h-4" />
          </div>
          <div className="leading-relaxed">
            <span className="font-semibold text-slate-900 dark:text-white">
              Regra ativa ({escopo}):{" "}
            </span>
            <span>{activeMeta.explanation}</span>
          </div>
        </div>

        {permiteEscolherRegraMunicipal && (
          <div className="pt-3.5 border-t border-slate-900/[0.07] dark:border-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {escopo === ESCOPO_POR_REGIAO && (
              <div className="lg:col-span-5 flex flex-col gap-1.5">
                <label
                  htmlFor="regiao-escopo-select"
                  className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Região Geográfica</span>
                  <HelpTooltip
                    title="Filtro por Região do Brasil"
                    summary="Filtra apenas as Atas de Registro de Preços dos órgãos localizados nos estados da região escolhida:"
                    options={REGIOES_BRASIL.map((r) => ({
                      label: `Região ${r.nome}`,
                      description: `Abrange os estados: ${r.descricaoUfs}.`,
                    }))}
                  />
                </label>
                <select
                  id="regiao-escopo-select"
                  value={regiaoFiltro}
                  onChange={(e) => onChangeRegiaoFiltro(e.target.value)}
                  className="input-glass px-3.5 py-2 rounded-xl text-xs font-semibold"
                >
                  {REGIOES_BRASIL.map((r) => (
                    <option key={r.nome} value={r.nome}>
                      Região {r.nome} ({r.siglasUf.join(", ")})
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Estados incluídos: <strong>{regiaoObj.descricaoUfs}</strong>
                </span>
              </div>
            )}

            <div
              className={`${
                escopo === ESCOPO_POR_REGIAO ? "lg:col-span-7" : "lg:col-span-12"
              } flex flex-col gap-2`}
            >
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Critério quanto aos Municípios</span>
                <HelpTooltip
                  title="Filtro de Municípios (Bilionários vs. Todos sem exceção)"
                  summary="Define quais prefeituras e órgãos municipais serão aceitos na pesquisa (habilitado para 'Todos os órgãos do Brasil' e 'ARPs por Região'):"
                  options={[
                    {
                      label:
                        "Apenas os municípios bilionários (Padrão pré-selecionado)",
                      description:
                        "Aceita apenas atas municipais pertencentes aos 177 municípios brasileiros com orçamento anual (LOA 2026) ≥ R$ 1 bilhão, garantindo maior porte contratual e segurança amostral (Regras R1 e R2).",
                    },
                    {
                      label: "Todos os municípios sem exceção",
                      description:
                        "Aceita atas de todas as prefeituras e órgãos municipais (do Brasil ou da Região escolhida), sem qualquer restrição de orçamento municipal.",
                    },
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onChangeApenasMunicipiosBilionarios(true)}
                  className={`p-3 rounded-xl border text-left text-xs transition-all flex items-start gap-2.5 ${
                    apenasMunicipiosBilionarios
                      ? "bg-gradient-to-r from-[#0b4a75] to-[#0369a1] text-white border-sky-400/50 shadow-ocean-glow font-semibold"
                      : "bg-white/60 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-900/10 dark:border-white/10 hover:border-sky-500/40"
                  }`}
                >
                  <input
                    type="radio"
                    checked={apenasMunicipiosBilionarios}
                    onChange={() => onChangeApenasMunicipiosBilionarios(true)}
                    className="mt-0.5 accent-cyan-400"
                  />
                  <div>
                    <div className="font-bold">
                      Apenas municípios bilionários (≥ R$ 1 bi)
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        apenasMunicipiosBilionarios
                          ? "text-sky-100/90"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      Padrão recomendado — valida os 177 municípios (Regras R1/R2)
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onChangeApenasMunicipiosBilionarios(false)}
                  className={`p-3 rounded-xl border text-left text-xs transition-all flex items-start gap-2.5 ${
                    !apenasMunicipiosBilionarios
                      ? "bg-gradient-to-r from-[#0b4a75] to-[#0369a1] text-white border-sky-400/50 shadow-ocean-glow font-semibold"
                      : "bg-white/60 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-900/10 dark:border-white/10 hover:border-sky-500/40"
                  }`}
                >
                  <input
                    type="radio"
                    checked={!apenasMunicipiosBilionarios}
                    onChange={() => onChangeApenasMunicipiosBilionarios(false)}
                    className="mt-0.5 accent-cyan-400"
                  />
                  <div>
                    <div className="font-bold">Todos os municípios sem exceção</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        !apenasMunicipiosBilionarios
                          ? "text-sky-100/90"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      Aceita qualquer prefeitura sem filtro de porte orçamentário
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal of the 177 Billionaire Municipalities */}
      {showMunicipiosModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-md">
          <div className="glass-panel-strong rounded-3xl shadow-glass-lg max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-[#071a2f] via-[#0b4a75] to-[#0891b2] text-white flex items-center justify-between">
              <div>
                <h3 className="font-heading text-lg font-bold">
                  177 Municípios Brasileiros com Orçamento ≥ R$ 1 Bilhão (LOA 2026)
                </h3>
                <p className="text-xs text-sky-100/85 mt-0.5">
                  Validação estrita por Código IBGE (7 dígitos) ou Nome Exato Normalizado + UF (Regra R2)
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseMunicipiosModal}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                aria-label="Fechar lista de municípios"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-900/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row gap-3 bg-slate-900/[0.02] dark:bg-white/[0.02]">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchMun}
                  onChange={(e) => setSearchMun(e.target.value)}
                  placeholder="Filtrar por nome do município, código IBGE ou UF..."
                  className="input-glass w-full pl-9 pr-3 py-2 text-xs rounded-xl"
                />
              </div>
              <select
                value={filterUfMun}
                onChange={(e) => setFilterUfMun(e.target.value)}
                className="input-glass px-3 py-2 text-xs rounded-xl font-mono"
              >
                <option value="TODAS">
                  Todas as UFs ({municipiosData.length})
                </option>
                {UFS_BRASIL.map((uf) => (
                  <option key={uf.sigla} value={uf.sigla}>
                    {uf.sigla} — {uf.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-y-auto flex-1 p-4">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-900/10 dark:border-white/10 text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Código IBGE</th>
                    <th className="py-2.5 px-3">Município</th>
                    <th className="py-2.5 px-3">UF</th>
                    <th className="py-2.5 px-3">Perfil</th>
                    <th className="py-2.5 px-3 text-right">Porte Orçamentário</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                  {filteredMunicipios.map((m, idx) => (
                    <tr
                      key={m.codigo_ibge}
                      className="hover:bg-sky-500/[0.05] transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-sky-700 dark:text-sky-300 tabular-nums">
                        {m.codigo_ibge}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                        {m.municipio}
                      </td>
                      <td className="py-2.5 px-3 font-mono">{m.uf}</td>
                      <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                        {m.perfil_localizacao}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                        {m.porte_orcamentario}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-3.5 bg-slate-900/[0.03] dark:bg-white/[0.03] border-t border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Exibindo <strong className="text-slate-800 dark:text-slate-200">{filteredMunicipios.length}</strong> de{" "}
                <strong className="text-slate-800 dark:text-slate-200">{municipiosData.length}</strong> municípios
              </span>
              <button
                type="button"
                onClick={onCloseMunicipiosModal}
                className="btn-ocean-primary px-4 py-1.5 rounded-xl text-xs font-semibold"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
