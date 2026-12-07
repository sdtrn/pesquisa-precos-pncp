"use client";

import React, { useMemo } from "react";
import {
  Search,
  Sparkles,
  Calendar,
  Filter,
  BookmarkCheck,
  AlertCircle,
  SlidersHorizontal,
  RotateCcw,
  Percent,
  DollarSign,
  Calculator,
} from "lucide-react";
import {
  STATUS_VIGENTES,
  STATUS_NAO_VIGENTES,
  STATUS_TODOS,
  DATA_ASSINATURA,
  DATA_PUBLICACAO,
  DATA_VIGENCIA,
  PRESETS_EXEMPLOS,
  CRITERIO_MENOR_PRECO,
  CRITERIO_MAIOR_DESCONTO,
  OPCOES_CRITERIO,
  MODO_NORMALIZACAO_AUTO,
  OPCOES_MODO_NORMALIZACAO,
  BASE_COMPARACAO_MENSAL,
  OPCOES_BASE_COMPARACAO,
} from "@/data/constants";
import type {
  BaseComparacaoPreco,
  CriterioClassificacao,
  ModoNormalizacaoPreco,
} from "@/lib/domain/types";
import { detectarModoNormalizacaoSugerido } from "@/lib/domain/normalizador-precos";
import { HelpTooltip } from "@/components/HelpTooltip";

const OPCOES_STATUS = [STATUS_VIGENTES, STATUS_NAO_VIGENTES, STATUS_TODOS];
const OPCOES_DATA = [DATA_VIGENCIA, DATA_ASSINATURA, DATA_PUBLICACAO];

const RESUMO_TIPO_DATA: Record<string, string> = {
  [DATA_ASSINATURA]:
    "Filtra pela data em que a Ata foi assinada dentro do intervalo Inicial e Final.",
  [DATA_PUBLICACAO]:
    "Filtra pela data em que a Ata foi divulgada oficialmente no portal PNCP.",
  [DATA_VIGENCIA]:
    "Filtra atas cujo prazo de validade tenha pelo menos 1 dia dentro do intervalo Inicial e Final.",
};

interface SearchParametersFormProps {
  descricaoObjeto: string;
  onChangeDescricao: (val: string) => void;
  criterioClassificacao?: CriterioClassificacao;
  onChangeCriterioClassificacao?: (val: CriterioClassificacao) => void;
  modoNormalizacao?: ModoNormalizacaoPreco;
  onChangeModoNormalizacao?: (modo: ModoNormalizacaoPreco) => void;
  baseComparacao?: BaseComparacaoPreco;
  onChangeBaseComparacao?: (base: BaseComparacaoPreco) => void;
  statusArp: string;
  onChangeStatusArp: (val: string) => void;
  tipoData: string;
  onChangeTipoData: (val: string) => void;
  dataInicial: string;
  onChangeDataInicial: (val: string) => void;
  dataFinal: string;
  onChangeDataFinal: (val: string) => void;
  salvarNoHistorico: boolean;
  onChangeSalvarNoHistorico: (val: boolean) => void;
  onAnalyzeRequirements: () => void;
  onExecuteSearch: () => void;
  onResetSearch: () => void;
  hasActiveData?: boolean;
  isSearching: boolean;
}

export function SearchParametersForm({
  descricaoObjeto,
  onChangeDescricao,
  criterioClassificacao = CRITERIO_MENOR_PRECO,
  onChangeCriterioClassificacao,
  modoNormalizacao = MODO_NORMALIZACAO_AUTO,
  onChangeModoNormalizacao,
  baseComparacao = BASE_COMPARACAO_MENSAL,
  onChangeBaseComparacao,
  statusArp,
  onChangeStatusArp,
  tipoData,
  onChangeTipoData,
  dataInicial,
  onChangeDataInicial,
  dataFinal,
  onChangeDataFinal,
  salvarNoHistorico,
  onChangeSalvarNoHistorico,
  onAnalyzeRequirements,
  onExecuteSearch,
  onResetSearch,
  hasActiveData = false,
  isSearching,
}: SearchParametersFormProps) {
  const modoDetectado = useMemo(() => {
    return detectarModoNormalizacaoSugerido(descricaoObjeto);
  }, [descricaoObjeto]);
  const isDateInvalid = Boolean(
    dataInicial && dataFinal && dataInicial > dataFinal
  );

  return (
    <section
      aria-label="Parâmetros da Pesquisa"
      className="glass-panel rounded-3xl p-5 sm:p-6 mb-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#0b4a75] to-[#0891b2] text-white font-mono text-[11px] font-bold grid place-items-center shadow-sm">
            02
          </span>
          <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            Especificação do Objeto e Filtros Temporais
          </h2>
          <HelpTooltip
            title="Como configurar a Especificação e os Filtros Temporais?"
            summary="Informe o texto do objeto que deseja cotar e defina o recorte de vigência e datas das Atas:"
            options={[
              {
                label: "Objeto da compra",
                description:
                  "Cole a descrição do item do seu Termo de Referência. O sistema extrai automaticamente os termos-chave e requisitos mínimos (capacidade, dimensões, potência, etc.).",
              },
              {
                label: "Status da ARP",
                description:
                  "Escolha se deseja consultar apenas atas Vigentes hoje, apenas Não vigentes (vencidas) ou Todas.",
              },
              {
                label: "Filtrar período por",
                description:
                  "Define qual data da Ata será comparada com a Data inicial e a Data final escolhidas ao lado.",
              },
            ]}
          />
        </div>

        {/* Quick Preset Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
            Exemplos rápidos:
          </span>
          {PRESETS_EXEMPLOS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onChangeDescricao(preset.descricao);
                if (preset.criterioSugerido && onChangeCriterioClassificacao) {
                  onChangeCriterioClassificacao(preset.criterioSugerido);
                } else if (!preset.criterioSugerido && onChangeCriterioClassificacao) {
                  onChangeCriterioClassificacao(CRITERIO_MENOR_PRECO);
                }
                if (onChangeModoNormalizacao) {
                  if (preset.modoNormalizacaoSugerido) {
                    onChangeModoNormalizacao(preset.modoNormalizacaoSugerido);
                  } else {
                    onChangeModoNormalizacao(MODO_NORMALIZACAO_AUTO);
                  }
                }
              }}
              disabled={isSearching}
              className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/75 hover:bg-sky-600 hover:text-white dark:bg-white/[0.06] dark:hover:bg-sky-500 dark:hover:text-slate-950 text-slate-700 dark:text-slate-200 border border-slate-900/10 dark:border-white/10 transition-all"
            >
              {preset.titulo}
            </button>
          ))}
        </div>
      </div>

      {/* Object Specification Textarea */}
      <div className="mb-5">
        <label
          htmlFor="objeto-textarea"
          className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5 flex items-center gap-1.5"
        >
          <span>Objeto da compra (especificações técnicas mínimas e unidade)</span>
          <HelpTooltip
            title="Campo: Objeto da Compra"
            summary="Descreva o bem ou serviço que deseja pesquisar no PNCP."
            options={[
              {
                label: "Termos de busca automáticos",
                description:
                  "O sistema identifica o núcleo do objeto (ex.: 'ar condicionado split 12000', 'locação veículo hatch') para consultar na API do PNCP.",
              },
              {
                label: "Requisitos mínimos (Classificação A, B e C)",
                description:
                  "Medidas como '12000 BTUs', '8m x 100m', '200 micras' ou 'motor 1.0' viram regras automáticas: itens que atendem tudo recebem Classe A; itens com dados omissos recebem Classe B; itens inferiores são descartados (Classe C).",
              },
            ]}
          />
        </label>
        <textarea
          id="objeto-textarea"
          rows={3}
          value={descricaoObjeto}
          onChange={(e) => onChangeDescricao(e.target.value)}
          disabled={isSearching}
          placeholder="Ex.: Aparelho de ar condicionado tipo split inverter, capacidade de 12000 BTUs, ciclo frio, cor branca."
          className="input-glass w-full rounded-2xl px-4 py-3 text-sm placeholder:text-slate-400"
        />
      </div>

      {/* Critério de Julgamento / Classificação */}
      <div className="mb-4 p-3.5 rounded-2xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-slate-900/[0.02] dark:bg-white/[0.02]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Critério de Julgamento</span>
            <HelpTooltip
              title="Critério de Julgamento da ARP (Lei 14.133/2021)"
              summary="Define a métrica de vantajosidade e classificação de todas as Atas encontradas:"
              options={[
                {
                  label: "Menor Preço Unitário (R$) - Padrão",
                  description:
                    "Para aquisições comuns de materiais, locações e equipamentos, onde a ata mais vantajosa é a de menor valor monetário.",
                },
                {
                  label: "Maior Taxa de Desconto (%)",
                  description:
                    "Para gerenciamento de frota com fornecimento de combustível em rede credenciada de postos, cartões ou passagens aéreas, onde a melhor ata é a que oferece o maior percentual de desconto sobre a tabela de referência.",
                },
              ]}
            />
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            {criterioClassificacao === CRITERIO_MAIOR_DESCONTO
              ? "Ordenando por maior % de desconto (decrescente)"
              : "Ordenando por menor valor em R$ (crescente)"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {OPCOES_CRITERIO.map((opt) => {
            const isSelected = criterioClassificacao === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeCriterioClassificacao?.(opt.id)}
                disabled={isSearching}
                className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? "bg-white/95 dark:bg-sky-500/10 border-sky-600 dark:border-sky-400 ring-1 ring-sky-500/35 shadow-glass-sm"
                    : "bg-white/50 dark:bg-white/[0.03] border-slate-900/[0.08] dark:border-white/[0.08] text-slate-600 dark:text-slate-400 hover:border-sky-500/35"
                }`}
              >
                <div
                  className={`mt-0.5 p-1.5 rounded-lg ${
                    isSelected
                      ? "bg-sky-500/15 text-sky-700 dark:bg-sky-400/20 dark:text-sky-300"
                      : "bg-slate-900/[0.05] text-slate-500 dark:bg-white/[0.06] dark:text-slate-400"
                  }`}
                >
                  {opt.id === CRITERIO_MAIOR_DESCONTO ? (
                    <Percent className="w-3.5 h-3.5" />
                  ) : (
                    <DollarSign className="w-3.5 h-3.5" />
                  )}
                </div>
                <div>
                  <div
                    className={`text-xs font-semibold ${
                      isSelected
                        ? "text-slate-900 dark:text-white"
                        : "text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {opt.nome}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                    {opt.descricaoCurta}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Padronização de Preço Unitário */}
      <div className="mb-5 p-3.5 rounded-2xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-slate-900/[0.02] dark:bg-white/[0.02]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <Calculator className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Padronização de Preço Unitário (Lei 14.133/2021)</span>
            <HelpTooltip
              title="Padronização de Preço Unitário (Lei 14.133/2021)"
              summary="Permite comparar valores unitários homogêneos (mensal por posto ou veículo) dividindo valores globais ou anuais:"
              options={[
                {
                  label: "⚡ Automático (Detectado)",
                  description:
                    "Identifica automaticamente no objeto termos de postos de trabalho (vigilância, portaria, limpeza) ou locação de veículos/máquinas e aplica a normalização mensal por unidade.",
                },
                {
                  label: "🛡️ Mensal por Posto (R$/mês/posto)",
                  description:
                    "Calcula o valor unitário mensal por posto de serviço, dividindo pelo quantitativo de postos e vigência em meses.",
                },
                {
                  label: "🚗 Mensal por Veículo (R$/mês/veículo)",
                  description:
                    "Calcula o valor unitário mensal por veículo locado, dividindo pela frota e meses contratados.",
                },
                {
                  label: "⏹️ Desativado (Preço Bruto da Ata)",
                  description:
                    "Compara diretamente o valor homologado registrado no PNCP sem realizar normalização por unidade ou meses.",
                },
              ]}
            />
          </div>

          {modoNormalizacao === "auto" && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/10 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200 border border-sky-500/20">
              <Sparkles className="w-3 h-3 text-cyan-500 shrink-0" />
              <span>
                {modoDetectado === "posto_mes"
                  ? "Auto: Mensal por Posto"
                  : modoDetectado === "veiculo_mes"
                  ? "Auto: Mensal por Veículo"
                  : "Auto: Preço Bruto da Ata"}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {OPCOES_MODO_NORMALIZACAO.map((opt) => {
            const isSelected = modoNormalizacao === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeModoNormalizacao?.(opt.id)}
                disabled={isSearching}
                className={`flex flex-col p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? "bg-white/95 dark:bg-sky-500/10 border-sky-600 dark:border-sky-400 ring-1 ring-sky-500/35 shadow-glass-sm"
                    : "bg-white/50 dark:bg-white/[0.03] border-slate-900/[0.08] dark:border-white/[0.08] text-slate-600 dark:text-slate-400 hover:border-sky-500/35"
                }`}
              >
                <div
                  className={`text-xs font-semibold ${
                    isSelected
                      ? "text-slate-900 dark:text-white"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {opt.nome}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-1">
                  {opt.descricaoCurta}
                </div>
              </button>
            );
          })}
        </div>

        {/* Base de Comparação (Mensal, Anual ou Unitário Bruto) */}
        {criterioClassificacao !== CRITERIO_MAIOR_DESCONTO &&
          modoNormalizacao !== "desativado" && (
            <div className="mt-3 pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.07]">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Base Temporal de Comparação (Rigor CGM):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {OPCOES_BASE_COMPARACAO.map((bOpt) => {
                  const isBaseSel = baseComparacao === bOpt.id;
                  return (
                    <button
                      key={bOpt.id}
                      type="button"
                      onClick={() => onChangeBaseComparacao?.(bOpt.id)}
                      disabled={isSearching}
                      className={`px-3 py-2 rounded-xl border text-left transition-all ${
                        isBaseSel
                          ? "bg-white/95 dark:bg-cyan-500/10 border-cyan-600 dark:border-cyan-400 ring-1 ring-cyan-500/30"
                          : "bg-white/40 dark:bg-white/[0.02] border-slate-900/[0.07] dark:border-white/[0.07] text-slate-600 dark:text-slate-400 hover:border-cyan-500/35"
                      }`}
                    >
                      <div
                        className={`text-[11px] font-bold ${
                          isBaseSel
                            ? "text-slate-900 dark:text-white"
                            : "text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {bOpt.nome}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                        {bOpt.descricaoCurta}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
      </div>

      {/* Filters Grid: Status, Date Mode, Start Date, End Date */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div>
          <label
            htmlFor="status-arp-select"
            className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5"
          >
            <Filter className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Status da ARP</span>
            <HelpTooltip
              title="Filtro: Status da ARP"
              summary="Filtra as Atas de Registro de Preços conforme sua validade atual no calendário de Recife (UTC-3):"
              options={[
                {
                  label: "Vigentes (Recomendado)",
                  description:
                    "Retorna apenas atas cujo prazo de vigência ainda está ativo hoje e que não foram canceladas (em conformidade com a Lei 14.133/2021).",
                },
                {
                  label: "Não vigentes",
                  description:
                    "Retorna apenas atas cujo prazo de validade já encerrou (útil para séries históricas ou auditoria retroativa).",
                },
                {
                  label: "Todos",
                  description:
                    "Consulta simultaneamente atas vigentes e não vigentes, conferindo se Todos = Vigentes + Não vigentes na API do PNCP.",
                },
              ]}
            />
          </label>
          <select
            id="status-arp-select"
            value={statusArp}
            onChange={(e) => onChangeStatusArp(e.target.value)}
            disabled={isSearching}
            className="input-glass w-full rounded-xl px-3.5 py-2.5 text-xs font-medium"
          >
            {OPCOES_STATUS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="tipo-data-select"
            className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Filtrar período por</span>
            <HelpTooltip
              title="Filtro: Filtrar período por"
              summary="Escolhe qual data da Ata será verificada dentro do intervalo [Data inicial até Data final]:"
              options={[
                {
                  label: "Data de assinatura da ata",
                  description:
                    "Aceita apenas atas que foram ASSINADAS entre a Data inicial e a Data final. É a opção mais direta para garantir preços pactuados recentemente (ex.: últimos 12 meses).",
                },
                {
                  label: "Data de publicação no PNCP",
                  description:
                    "Aceita apenas atas que foram PUBLICADAS/DIVULGADAS no Portal Nacional de Contratações Públicas entre a Data inicial e a Data final.",
                },
                {
                  label: "Vigência (Interseção de validade)",
                  description:
                    "Aceita qualquer ata cujo período de validade (início ao fim da vigência) tenha pelo menos 1 dia em comum com o intervalo entre a Data inicial e a Data final.",
                },
              ]}
            />
          </label>
          <select
            id="tipo-data-select"
            value={tipoData}
            onChange={(e) => onChangeTipoData(e.target.value)}
            disabled={isSearching}
            className="input-glass w-full rounded-xl px-3.5 py-2.5 text-xs font-medium"
          >
            {OPCOES_DATA.map((td) => (
              <option key={td} value={td}>
                {td}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
            {RESUMO_TIPO_DATA[tipoData] || RESUMO_TIPO_DATA[DATA_VIGENCIA]}
          </p>
        </div>

        <div>
          <label
            htmlFor="data-inicial-input"
            className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5"
          >
            <span>Data inicial (inclusiva)</span>
            <HelpTooltip
              title="Filtro: Data Inicial (Inclusiva)"
              summary="Define o primeiro dia aceito para o período da pesquisa (no calendário oficial America/Recife)."
              options={[
                {
                  label: "Com Data de assinatura da ata",
                  description:
                    "Descarta atas assinadas antes desta data inicial.",
                },
                {
                  label: "Com Data de publicação no PNCP",
                  description:
                    "Descarta atas publicadas no PNCP antes desta data inicial.",
                },
                {
                  label: "Com Vigência",
                  description:
                    "Descarta atas cuja vigência tenha terminado antes desta data inicial.",
                },
              ]}
              align="center"
            />
          </label>
          <input
            id="data-inicial-input"
            type="date"
            value={dataInicial}
            onChange={(e) => onChangeDataInicial(e.target.value)}
            disabled={isSearching}
            className="input-glass w-full rounded-xl px-3.5 py-2 text-xs font-mono"
          />
        </div>

        <div>
          <label
            htmlFor="data-final-input"
            className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5"
          >
            <span>Data final (inclusiva)</span>
            <HelpTooltip
              title="Filtro: Data Final (Inclusiva)"
              summary="Define o último dia aceito para o período da pesquisa (no calendário oficial America/Recife)."
              options={[
                {
                  label: "Com Data de assinatura da ata",
                  description:
                    "Descarta atas assinadas após esta data final.",
                },
                {
                  label: "Com Data de publicação no PNCP",
                  description:
                    "Descarta atas publicadas no PNCP após esta data final.",
                },
                {
                  label: "Com Vigência",
                  description:
                    "Descarta atas cuja vigência só comece depois desta data final.",
                },
              ]}
              align="right"
            />
          </label>
          <input
            id="data-final-input"
            type="date"
            value={dataFinal}
            onChange={(e) => onChangeDataFinal(e.target.value)}
            disabled={isSearching}
            className="input-glass w-full rounded-xl px-3.5 py-2 text-xs font-mono"
          />
        </div>
      </div>

      {isDateInvalid && (
        <div className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            A <strong>Data inicial</strong> não pode ser posterior à{" "}
            <strong>Data final</strong>. Corrija o intervalo para prosseguir.
          </span>
        </div>
      )}

      {/* Bottom Bar: History Toggle + Action Buttons */}
      <div className="pt-4 border-t border-slate-900/[0.07] dark:border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-3 cursor-pointer select-none">
            <div className="relative">
              <input
                type="checkbox"
                checked={salvarNoHistorico}
                onChange={(e) => onChangeSalvarNoHistorico(e.target.checked)}
                disabled={isSearching}
                className="sr-only peer"
              />
              <div className="w-10 h-5 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-sky-600 dark:peer-checked:bg-sky-500 transition-colors" />
              <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-5" />
            </div>
            <div className="text-xs">
              <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <BookmarkCheck className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                <span>Salvar automaticamente no Histórico</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Grava localmente com carimbo{" "}
                <code className="font-mono">DD/MM/AAAA HH:MM:SS</code> para restauração imediata
              </p>
            </div>
          </label>
          <HelpTooltip
            title="Opção: Salvar no Histórico de Pesquisas"
            summary="Controla se esta pesquisa será gravada automaticamente no banco de dados do seu navegador (IndexedDB):"
            options={[
              {
                label: "Ativado (Recomendado)",
                description:
                  "Assim que a busca terminar, salva todos os resultados, gráficos e a data/hora exata da consulta no menu 'Histórico de Pesquisas'.",
              },
              {
                label: "Desativado",
                description:
                  "Não salva automaticamente ao concluir a busca (mas você ainda poderá clicar no botão 'Salvar no Histórico' manualmente depois, se desejar).",
              },
            ]}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onResetSearch}
            disabled={!descricaoObjeto.trim() && !hasActiveData && !isSearching}
            title="Limpar descrição, filtros, requisitos e resultados para iniciar uma nova pesquisa do zero"
            className="btn-glass inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-400/30 disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpar / Nova</span>
          </button>

          <button
            type="button"
            onClick={onAnalyzeRequirements}
            disabled={isSearching || !descricaoObjeto.trim()}
            className="btn-glass inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-sky-800 dark:text-sky-200 disabled:opacity-50"
          >
            <SlidersHorizontal className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>Revisar Termos & Requisitos</span>
          </button>

          <button
            type="button"
            onClick={onExecuteSearch}
            disabled={isSearching || !descricaoObjeto.trim() || isDateInvalid}
            className="btn-ocean-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            <span>
              {isSearching ? "Consultando PNCP..." : "Pesquisar Atas no PNCP"}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
