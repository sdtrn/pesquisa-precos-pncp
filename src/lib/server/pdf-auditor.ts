import crypto from "node:crypto";
import { generateText, Output, type LanguageModel } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import { extractText } from "unpdf";
import {
  AUDIT_PDF_MAX_BYTES,
  AUDIT_PDF_TIMEOUT_MS,
  AUDIT_SCHEMA_VERSION,
  BASE_COMPARACAO_ANUAL,
  BASE_COMPARACAO_BRUTO,
  BASE_COMPARACAO_MENSAL,
} from "@/data/constants";
import { formatarBRL, removerAcentos } from "@/lib/domain/normalizador-precos";
import { PNCPClient } from "@/lib/domain/pncp-client";
import type {
  ArquivoArp,
  BaseComparacaoPreco,
  EvidenciaAuditoriaPdf,
  ItemCandidato,
  ModoNormalizacaoPreco,
  ResultadoPesquisa,
  StatusValidacaoCgm,
} from "@/lib/domain/types";
import {
  buscarCacheAuditoriaPdfLote,
  carregarEnvLocal,
  salvarCacheAuditoriaPdf,
  type CacheAuditoriaPdfRow,
} from "@/lib/server/db";

export const AuditoriaPdfGeminiSchema = z.object({
  item_encontrado_nesta_arp: z
    .boolean()
    .describe("True apenas se o item específico e/ou seu fornecedor estiverem efetivamente registrados neste PDF."),
  numero_arp_oficial: z
    .string()
    .nullable()
    .describe("Número oficial da Ata de Registro de Preços impresso no documento (ex: '015/2026')."),
  numero_pregao_oficial: z
    .string()
    .nullable()
    .describe("Número oficial do Pregão / Licitação impresso no documento (ex: 'Pregão Eletrônico nº 01/2026')."),
  fornecedor_cnpj_confirmado: z
    .string()
    .nullable()
    .describe("CNPJ/CPF da empresa vencedora conforme consta no documento."),
  eh_lote_global: z
    .boolean()
    .describe("True se o PDF trouxer apenas valor global do lote sem detalhar o preço unitário deste item."),
  eh_termo_aditivo_reajuste: z
    .boolean()
    .describe("True se este documento for um Termo Aditivo / Apostilamento que altera/reajusta o valor unitário."),
  valor_unitario_confirmado: z
    .number()
    .nullable()
    .describe("Preço unitário numérico em Reais (ex: 2950.00) comprovado no documento para o item. Null se não existir."),
  unidade_medida_confirmada: z
    .string()
    .nullable()
    .describe("Unidade exata associada a esse valor no PDF (ex: 'Mês/Veículo', 'Posto/Mês', 'Ano', 'Diária', 'Unidade')."),
  periodicidade_confirmada: z
    .enum([
      "mensal",
      "anual",
      "plurianual",
      "diaria",
      "km",
      "hora",
      "global",
      "indeterminada",
    ])
    .describe("Periodicidade real do valor_unitario_confirmado no PDF."),
  meses_periodo: z
    .number()
    .int()
    .min(1)
    .max(120)
    .nullable()
    .describe("Quantidade de meses cobertos pelo valor_unitario_confirmado (1 se mensal, 12 se anual, 24 se 24 meses)."),
  quantidade_unidades_no_valor: z
    .number()
    .int()
    .min(1)
    .max(10000)
    .nullable()
    .describe("Se o valor_unitario_confirmado ainda englobar N veículos/postos juntos (ex: 3 postos no mesmo valor), informe N; caso já seja de 1 unidade, informe 1."),
  pagina_evidencia: z
    .number()
    .int()
    .min(1)
    .nullable()
    .describe("Número da página (base 1) onde o valor unitário e o item foram encontrados."),
  trecho_literal: z
    .string()
    .nullable()
    .describe("Trecho curto e literal da linha/tabela do PDF que comprova o número da ARP, item e valor."),
  confianca: z
    .number()
    .min(0)
    .max(1)
    .describe("Grau de confiança da auditoria (0.00 a 1.00). Use >= 0.90 apenas quando número da ARP, item, unidade e valor estiverem inequívocos."),
  observacao_auditoria: z
    .string()
    .nullable()
    .describe("Resumo objetivo de divergências, reajustes de aditivo ou motivos de eventual impossibilidade de confirmação."),
});

export type AuditoriaPdfGeminiResult = z.infer<typeof AuditoriaPdfGeminiSchema>;

export interface ExtracaoUnpdfResult {
  paginas: string[];
  totalChars: number;
  pareceEscaneado: boolean;
}

export async function extrairPaginasTextoUnpdf(
  pdfBuf: Buffer
): Promise<ExtracaoUnpdfResult> {
  if (!pdfBuf || pdfBuf.length < 16) {
    return { paginas: [], totalChars: 0, pareceEscaneado: true };
  }
  try {
    const res = await extractText(new Uint8Array(pdfBuf), { mergePages: false });
    const paginas: string[] = Array.isArray(res.text)
      ? res.text.map((p: unknown) => String(p || ""))
      : [String(res.text || "")];
    const totalChars = paginas.reduce((acc: number, p: string) => acc + p.trim().length, 0);
    const mediaPorPagina = paginas.length > 0 ? totalChars / paginas.length : 0;
    const pareceEscaneado = totalChars < 120 || mediaPorPagina < 80;
    return { paginas, totalChars, pareceEscaneado };
  } catch {
    return { paginas: [], totalChars: 0, pareceEscaneado: true };
  }
}

function formatarVariacoesValorPtbr(valor: number): string[] {
  if (!Number.isFinite(valor) || valor <= 0) return [];
  const comMilhar = valor.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const semMilhar = valor.toFixed(2).replace(".", ",");
  return Array.from(new Set([comMilhar, semMilhar]));
}

function normalizarDigitos(s?: string | null): string {
  return String(s || "").replace(/\D/g, "");
}

/**
 * Fast Path determinístico sem chamada de IA:
 * Valida texto nativo do PDF quando CNPJ/fornecedor, nº da ARP e valor exato da API
 * coincidem na mesma página sem termos aditivos nem lotes globais.
 */
export function tentarValidacaoExataLocalUnpdf(
  paginas: string[],
  item: ItemCandidato,
  urlDocumento?: string,
  sha256Pdf?: string
): CacheAuditoriaPdfRow | null {
  if (!paginas || paginas.length === 0) return null;
  if (item.eh_item_sintetico_ata || item.quarentena) return null;
  if (item.normalizado) return null;
  if (item.risco_auditoria?.includes("lote_global")) return null;
  if (item.risco_auditoria?.includes("unidade_ambigua")) return null;
  if (item.arquivos_arp?.some((a) => a.ehTermoAditivo)) return null;

  const valorApi = item.valor_api_pncp ?? item.valor_unitario;
  if (!Number.isFinite(valorApi) || valorApi <= 0) return null;

  const totalChars = paginas.reduce((acc, p) => acc + p.trim().length, 0);
  if (totalChars < 120) return null;

  const variacoesValor = formatarVariacoesValorPtbr(valorApi);
  const cnpjFornDigitos = normalizarDigitos(item.fornecedor_cnpj || item.fornecedor);
  const nomeFornTokens = removerAcentos(item.fornecedor || "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !/^\d+$/.test(w))
    .slice(0, 3);

  const arpNumLimpo = removerAcentos(item.numero_arp_oficial || item.numero_arp_licitacao || "");
  const arpBaseMatch = arpNumLimpo.match(/\b(\d{1,5}\/\d{2,4})\b/);
  const arpCodigo = arpBaseMatch ? arpBaseMatch[1] : "";

  const textoCompleto = paginas.join("\n");
  const textoCompletoDigitos = normalizarDigitos(textoCompleto);
  const textoCompletoNorm = removerAcentos(textoCompleto);

  const temArpNoDoc = !arpCodigo || textoCompletoNorm.includes(arpCodigo);
  if (!temArpNoDoc) return null;

  const temFornecedorNoDoc =
    (cnpjFornDigitos.length >= 11 && textoCompletoDigitos.includes(cnpjFornDigitos)) ||
    (nomeFornTokens.length >= 2 &&
      nomeFornTokens.filter((t) => textoCompletoNorm.includes(t)).length >= 2);
  if (!temFornecedorNoDoc) return null;

  for (let idx = 0; idx < paginas.length; idx++) {
    const pagTexto = paginas[idx];
    const pagCompacta = pagTexto.replace(/\s+/g, " ");
    for (const vStr of variacoesValor) {
      const pos = pagCompacta.indexOf(vStr);
      if (pos !== -1) {
        const inicio = Math.max(0, pos - 70);
        const fim = Math.min(pagCompacta.length, pos + vStr.length + 70);
        const trecho = pagCompacta.slice(inicio, fim).trim();
        const chaveCompra = `${item.cnpj_orgao}|${item.ano_compra}|${item.seq_compra}`;
        const chaveAta = `${chaveCompra}|${item.seq_ata}`;

        return {
          chave_compra: chaveCompra,
          chave_ata: chaveAta,
          numero_item: item.numero_item_lote,
          versao_schema: AUDIT_SCHEMA_VERSION,
          sha256_pdf: sha256Pdf ?? null,
          url_documento: urlDocumento ?? item.link_download_arp ?? item.link_ata_pncp,
          eh_termo_aditivo: false,
          seq_ata_confirmada: item.seq_ata,
          numero_arp_oficial: item.numero_arp_oficial ?? null,
          numero_pregao_oficial: item.numero_compra_oficial ?? null,
          fornecedor_cnpj_confirmado: item.fornecedor_cnpj ?? null,
          item_encontrado: true,
          eh_lote_global: false,
          valor_unitario_pdf: valorApi,
          unidade_medida_pdf: item.unidade_fornecimento,
          periodicidade_pdf: item.periodicidade_detectada || "mensal",
          meses_periodo: 1,
          quantidade_unidades_no_valor: 1,
          pagina_evidencia: idx + 1,
          trecho_literal: trecho,
          fonte_auditoria: "unpdf_exato",
          modelo_ia: null,
          confianca: 0.97,
          observacao_auditoria: "Valor unitário, fornecedor e nº da ARP validados diretamente no texto nativo do PDF.",
        };
      }
    }
  }

  return null;
}

export function resolverModeloGemini(nivel: "fast" | "pro"): {
  model: LanguageModel;
  modelId: string;
} | null {
  carregarEnvLocal();
  const modelId =
    nivel === "fast"
      ? process.env.GEMINI_AUDIT_MODEL_FAST || "gemini-3.5-flash-lite"
      : process.env.GEMINI_AUDIT_MODEL_PRO || "gemini-3.5-flash";

  const apiKey =
    process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (apiKey && apiKey.trim()) {
    const google = createGoogleGenerativeAI({ apiKey: apiKey.trim() });
    return { model: google(modelId), modelId };
  }

  if (
    (process.env.AI_GATEWAY_API_KEY && process.env.AI_GATEWAY_API_KEY.trim()) ||
    (process.env.VERCEL_OIDC_TOKEN && process.env.VERCEL_OIDC_TOKEN.trim())
  ) {
    const gwModel = `google/${modelId}`;
    return { model: gwModel as unknown as LanguageModel, modelId: gwModel };
  }

  return null;
}

function listarModelosCandidatos(
  nivel: "fast" | "pro"
): Array<{ model: LanguageModel; modelId: string }> {
  carregarEnvLocal();
  const baseLista =
    nivel === "fast"
      ? [
          process.env.GEMINI_AUDIT_MODEL_FAST || "gemini-3.5-flash-lite",
          "gemini-3.5-flash",
          "gemini-4-hydrogen",
        ]
      : [
          process.env.GEMINI_AUDIT_MODEL_PRO || "gemini-3.5-flash",
          "gemini-3.5-flash-lite",
          "gemini-4-hydrogen",
          "gemini-4-neon",
        ];

  const idsUnicos = Array.from(
    new Set(baseLista.map((id) => String(id || "").trim()).filter(Boolean))
  );

  const apiKey =
    process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (apiKey && apiKey.trim()) {
    const google = createGoogleGenerativeAI({ apiKey: apiKey.trim() });
    return idsUnicos.map((modelId) => ({ model: google(modelId), modelId }));
  }

  if (
    (process.env.AI_GATEWAY_API_KEY && process.env.AI_GATEWAY_API_KEY.trim()) ||
    (process.env.VERCEL_OIDC_TOKEN && process.env.VERCEL_OIDC_TOKEN.trim())
  ) {
    return idsUnicos.map((id) => {
      const gwModel = `google/${id}`;
      return { model: gwModel as unknown as LanguageModel, modelId: gwModel };
    });
  }

  return [];
}

export function temCredencialIaAuditoria(): boolean {
  return resolverModeloGemini("fast") !== null;
}

async function executarChamadaGemini(options: {
  nivel: "fast" | "pro";
  pdfBuf: Buffer;
  paginasTexto: string[];
  pareceEscaneado: boolean;
  item: ItemCandidato;
  ehTermoAditivo: boolean;
  abortSignal?: AbortSignal;
}): Promise<{ resultado: AuditoriaPdfGeminiResult; modelId: string; nivel: "fast" | "pro" } | null> {
  const candidatos = listarModelosCandidatos(options.nivel);
  if (candidatos.length === 0) return null;

  const { item } = options;
  const promptUsuario = [
    `Audite este documento oficial (${options.ehTermoAditivo ? "Termo Aditivo / Apostilamento" : "Ata de Registro de Preços"}) do PNCP.`,
    `Dados registrados na API do PNCP para conferência:`,
    `- Órgão Gerenciador: ${item.orgao_gerenciador_uf}`,
    `- Nº da ARP / Compra na API: ${item.numero_arp_licitacao}`,
    `- Nº do Item/Lote: ${item.numero_item_lote}`,
    `- Descrição do Item na API: ${item.descricao_objeto}`,
    item.especificacao_complementar
      ? `- Especificação Complementar: ${item.especificacao_complementar}`
      : "",
    `- Fornecedor na API: ${item.fornecedor}`,
    `- Quantitativo na API: ${item.quantitativo_previsto_arp}`,
    `- Unidade na API: ${item.unidade_fornecimento}`,
    `- Valor registrado na API: ${item.valor_api_pncp ?? item.valor_unitario}`,
    "",
    "INSTRUÇÕES RIGOROSAS DE AUDITORIA (Controladoria-Geral do Município):",
    "1. Confirme se ESTE PDF realmente contém o item e o fornecedor acima (em licitações com múltiplas ARPs, um PDF pode ser de outro fornecedor/item — se não estiver neste PDF, retorne item_encontrado_nesta_arp = false).",
    "2. Extraia o número oficial da ARP e do Pregão impressos no cabeçalho/texto do documento.",
    "3. Localize o PREÇO UNITÁRIO vigente deste item específico. Se for um Lote Global com tabela detalhada no PDF, extraia o preço unitário do item específico (veículo/posto/serviço) e marque eh_lote_global = false; se o PDF só informar o valor global do lote sem detalhar o preço unitário, marque eh_lote_global = true e valor_unitario_confirmado = null.",
    "4. Informe a unidade e a periodicidade reais desse valor no PDF (mensal, anual, plurianual, diaria, km, hora, global) e quantos meses ele cobre (meses_periodo).",
    "5. Se o valor extraído ainda somar N veículos ou N postos (ex: valor mensal para 3 veículos juntos), informe quantidade_unidades_no_valor = N; caso já seja de 1 unidade, informe 1.",
    "6. Cite exatamente pagina_evidencia (base 1) e um trecho_literal curto copiado da tabela/cláusula.",
  ]
    .filter(Boolean)
    .join("\n");

  const usarTextoExtraido =
    !options.pareceEscaneado &&
    options.paginasTexto.length > 0 &&
    options.pdfBuf.length > 2 * 1024 * 1024;

  const textoCompactado = usarTextoExtraido
    ? options.paginasTexto
        .map((p, i) => `=== PÁGINA ${i + 1} ===\n${p}`)
        .join("\n\n")
        .slice(0, 120000)
    : "";

  const contentParts = usarTextoExtraido
    ? [
        {
          type: "text" as const,
          text: `${promptUsuario}\n\nTEXTO EXTRAÍDO DO PDF:\n${textoCompactado}`,
        },
      ]
    : [
        { type: "text" as const, text: promptUsuario },
        {
          type: "file" as const,
          mediaType: "application/pdf",
          data: options.pdfBuf,
        },
      ];

  const timeoutPorTentativaMs = options.nivel === "pro" ? 25000 : 20000;
  let ultimoErro: unknown = null;
  for (const cand of candidatos) {
    if (options.abortSignal?.aborted) break;
    const signalTentativa = options.abortSignal
      ? AbortSignal.any([
          options.abortSignal,
          AbortSignal.timeout(timeoutPorTentativaMs),
        ])
      : AbortSignal.timeout(timeoutPorTentativaMs);
    try {
      const { output } = await generateText({
        model: cand.model,
        output: Output.object({ schema: AuditoriaPdfGeminiSchema }),
        instructions:
          "Você é um auditor técnico de licitações da Controladoria-Geral do Município (CGM). Nunca invente ou estime valores: só retorne valores e números de ARP literalmente comprovados no documento anexo.",
        messages: [
          {
            role: "user",
            content: contentParts,
          },
        ],
        maxRetries: 0,
        abortSignal: signalTentativa,
      });

      return { resultado: output, modelId: cand.modelId, nivel: options.nivel };
    } catch (err) {
      if (options.abortSignal?.aborted) {
        throw err;
      }
      ultimoErro = err;
      // Continua para o próximo modelo candidato em caso de timeout, pico de demanda (503) ou cota (429)
    }
  }

  if (ultimoErro) {
    throw ultimoErro;
  }
  return null;
}

/**
 * Função pura que aplica o resultado da auditoria (cache PostgreSQL ou PDF ao vivo)
 * sobre um `ItemCandidato`, respeitando precedência da ARP oficial, conversão de base e Quarentena CGM.
 */
export function aplicarResultadoAuditoriaNoItem(
  item: ItemCandidato,
  auditoria: CacheAuditoriaPdfRow,
  baseComparacao: BaseComparacaoPreco = BASE_COMPARACAO_MENSAL,
  modoNormalizacao: ModoNormalizacaoPreco = "auto"
): ItemCandidato {
  const atualizado: ItemCandidato = { ...item };
  const valorApiRef =
    atualizado.valor_api_pncp ??
    atualizado.valor_original ??
    atualizado.valor_unitario;
  atualizado.valor_api_pncp = valorApiRef;

  const evidencia: EvidenciaAuditoriaPdf = {
    fonte:
      (auditoria.fonte_auditoria as EvidenciaAuditoriaPdf["fonte"]) ||
      "gemini_fast",
    modelo: auditoria.modelo_ia ?? undefined,
    pagina: auditoria.pagina_evidencia ?? undefined,
    trecho: auditoria.trecho_literal ?? undefined,
    url_documento: auditoria.url_documento ?? atualizado.link_download_arp,
    eh_termo_aditivo: auditoria.eh_termo_aditivo,
    confianca: auditoria.confianca ?? undefined,
    auditado_em: auditoria.auditado_em
      ? String(auditoria.auditado_em)
      : new Date().toISOString(),
  };
  atualizado.evidencia_pdf = evidencia;

  if (auditoria.numero_arp_oficial) {
    atualizado.numero_arp_oficial = auditoria.numero_arp_oficial;
  }
  if (auditoria.numero_pregao_oficial) {
    atualizado.numero_compra_oficial = auditoria.numero_pregao_oficial;
  }
  if (auditoria.numero_arp_oficial || auditoria.numero_pregao_oficial) {
    const arpPart = auditoria.numero_arp_oficial
      ? `ARP nº ${auditoria.numero_arp_oficial.replace(/^ARP\s+n[º°]\s*/i, "")}`
      : atualizado.numero_arp_licitacao.split(" — ")[0];
    const compPart =
      auditoria.numero_pregao_oficial ||
      atualizado.numero_compra_oficial ||
      atualizado.numero_arp_licitacao.split(" — ")[1] ||
      "";
    atualizado.numero_arp_licitacao = compPart
      ? `${arpPart} — ${compPart}`
      : arpPart;
  }

  if (auditoria.seq_ata_confirmada && atualizado.atas_candidatas_compra) {
    const cand = atualizado.atas_candidatas_compra.find(
      (c) => c.seq_ata === auditoria.seq_ata_confirmada
    );
    if (cand) {
      atualizado.seq_ata = cand.seq_ata;
      atualizado.link_ata_pncp = cand.link_ata_pncp;
      if (cand.arquivos_arp && cand.arquivos_arp.length > 0) {
        atualizado.arquivos_arp = cand.arquivos_arp;
        atualizado.link_download_arp = cand.arquivos_arp[0].url;
      }
    }
  }

  const conf = auditoria.confianca ?? 0;
  const per = auditoria.periodicidade_pdf || "indeterminada";
  const unidadeIncompativel =
    baseComparacao !== BASE_COMPARACAO_BRUTO &&
    modoNormalizacao !== "desativado" &&
    (per === "diaria" || per === "km" || per === "hora");

  if (
    !auditoria.item_encontrado ||
    auditoria.eh_lote_global ||
    auditoria.valor_unitario_pdf === null ||
    auditoria.valor_unitario_pdf <= 0 ||
    conf < 0.75 ||
    unidadeIncompativel
  ) {
    atualizado.quarentena = true;
    atualizado.status_validacao_cgm = "quarentena";
    atualizado.motivo_quarentena = auditoria.eh_lote_global
      ? "Lote global no PDF sem detalhamento unitário do item — conferência manual necessária"
      : unidadeIncompativel
      ? `Unidade comprovada no PDF (${auditoria.unidade_medida_pdf || per}) incompatível com base ${baseComparacao}`
      : auditoria.observacao_auditoria ||
        "Item ou preço unitário não confirmado com segurança no PDF da ARP";
    return atualizado;
  }

  // Calcular valor convertido conforme baseComparacao a partir do valor comprovado no PDF
  const valBrutoPdf = Number(auditoria.valor_unitario_pdf);
  const qtdUnid =
    auditoria.quantidade_unidades_no_valor &&
    auditoria.quantidade_unidades_no_valor > 1
      ? auditoria.quantidade_unidades_no_valor
      : 1;
  const mesesPdf =
    auditoria.meses_periodo && auditoria.meses_periodo > 1
      ? auditoria.meses_periodo
      : per === "anual"
      ? 12
      : 1;

  let valorPdfNaBase = valBrutoPdf;
  let formulaPdf = "";
  const strBrutoPdf = formatarBRL(valBrutoPdf);
  const sufixo =
    modoNormalizacao === "posto_mes"
      ? "posto"
      : modoNormalizacao === "veiculo_mes"
      ? "veículo"
      : "un";

  if (baseComparacao === BASE_COMPARACAO_BRUTO || modoNormalizacao === "desativado") {
    valorPdfNaBase = valBrutoPdf;
  } else if (baseComparacao === BASE_COMPARACAO_MENSAL) {
    const divisor = qtdUnid * mesesPdf;
    if (divisor > 1) {
      valorPdfNaBase = Math.round((valBrutoPdf / divisor) * 100) / 100;
      const strConv = formatarBRL(valorPdfNaBase);
      if (qtdUnid > 1 && mesesPdf > 1) {
        formulaPdf = `PDF pág. ${auditoria.pagina_evidencia || "?"}: ${strBrutoPdf} ÷ (${mesesPdf} m × ${qtdUnid} un.) = ${strConv}/mês/${sufixo}`;
      } else if (mesesPdf > 1) {
        formulaPdf = `PDF pág. ${auditoria.pagina_evidencia || "?"}: ${strBrutoPdf} ÷ ${mesesPdf} m = ${strConv}/mês/${sufixo}`;
      } else {
        formulaPdf = `PDF pág. ${auditoria.pagina_evidencia || "?"}: ${strBrutoPdf} ÷ ${qtdUnid} un. = ${strConv}/mês/${sufixo}`;
      }
    }
  } else if (baseComparacao === BASE_COMPARACAO_ANUAL) {
    const mensalUnit = valBrutoPdf / (qtdUnid * mesesPdf);
    if (qtdUnid === 1 && mesesPdf === 12) {
      valorPdfNaBase = valBrutoPdf;
    } else {
      valorPdfNaBase = Math.round(mensalUnit * 12 * 100) / 100;
      formulaPdf = `PDF pág. ${auditoria.pagina_evidencia || "?"}: convertido para base anual = ${formatarBRL(valorPdfNaBase)}/ano/${sufixo}`;
    }
  }

  const valorAnterior = atualizado.valor_unitario;
  const diffRelativa =
    valorAnterior > 0
      ? Math.abs(valorPdfNaBase - valorAnterior) / valorAnterior
      : 1;
  const houveDivergencia =
    diffRelativa > 0.005 || Boolean(auditoria.eh_termo_aditivo);

  atualizado.valor_pdf_arp = valorPdfNaBase;
  atualizado.valor_original = valBrutoPdf;
  if (auditoria.unidade_medida_pdf) {
    atualizado.unidade_original = auditoria.unidade_medida_pdf;
  }
  if (formulaPdf) {
    atualizado.formula_normalizacao = formulaPdf;
    atualizado.normalizado = true;
  }
  atualizado.valor_unitario = valorPdfNaBase;
  atualizado.divergencia_api_pdf = houveDivergencia;
  atualizado.quarentena = false;
  atualizado.motivo_quarentena = undefined;
  atualizado.vinculo_arp_confirmado = true;
  atualizado.periodicidade_detectada = per;

  const statusFinal: StatusValidacaoCgm = houveDivergencia
    ? "corrigido_pdf"
    : "verificado_pdf";
  atualizado.status_validacao_cgm = statusFinal;

  return atualizado;
}

async function baixarPdfComTimeout(
  client: PNCPClient,
  url: string
): Promise<{ buf: Buffer; sha256: string } | null> {
  const buf = await client.baixarArquivoBuffer(url, AUDIT_PDF_TIMEOUT_MS);
  if (!buf || buf.length < 16 || buf.length > AUDIT_PDF_MAX_BYTES) {
    return null;
  }
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  return { buf, sha256 };
}

/**
 * Executa a auditoria híbrida completa (Fast Path `unpdf` -> Escalonamento Gemini Flash/Pro)
 * em um único `ItemCandidato`, considerando Termos Aditivos e compras Multi-ARP.
 */
export async function auditarItemNoPdfOficial(
  item: ItemCandidato,
  options: {
    baseComparacao?: BaseComparacaoPreco;
    modoNormalizacao?: ModoNormalizacaoPreco;
    abortSignal?: AbortSignal;
    client?: PNCPClient;
  } = {}
): Promise<{ itemAtualizado: ItemCandidato; cacheRow: CacheAuditoriaPdfRow | null }> {
  const baseComparacao = options.baseComparacao ?? BASE_COMPARACAO_MENSAL;
  const modoNormalizacao = options.modoNormalizacao ?? "auto";
  const client = options.client ?? new PNCPClient(true);
  const chaveCompra = `${item.cnpj_orgao}|${item.ano_compra}|${item.seq_compra}`;

  // 1. Montar lista ordenada de documentos candidatos a auditar
  const docsParaAuditar: Array<{
    seqAta: string;
    url: string;
    ehTermoAditivo: boolean;
  }> = [];

  if (
    !item.vinculo_arp_confirmado &&
    Array.isArray(item.atas_candidatas_compra) &&
    item.atas_candidatas_compra.length >= 2
  ) {
    const cands = item.atas_candidatas_compra.slice(0, 6);
    await Promise.all(
      cands.map(async (c) => {
        if (!c.arquivos_arp || c.arquivos_arp.length === 0) {
          c.arquivos_arp = await client.obterArquivosAta(
            item.cnpj_orgao,
            item.ano_compra,
            item.seq_compra,
            c.seq_ata
          );
        }
      })
    );
    for (const c of cands) {
      const arqs = c.arquivos_arp || [];
      const principal =
        arqs.find((a) => !a.ehTermoAditivo) || arqs[0];
      if (principal?.url) {
        docsParaAuditar.push({
          seqAta: c.seq_ata,
          url: principal.url,
          ehTermoAditivo: Boolean(principal.ehTermoAditivo),
        });
      }
    }
  } else {
    let arqs = item.arquivos_arp;
    if (!arqs || arqs.length === 0) {
      arqs = await client.obterArquivosAta(
        item.cnpj_orgao,
        item.ano_compra,
        item.seq_compra,
        item.seq_ata
      );
      item.arquivos_arp = arqs;
      if (arqs.length > 0) item.link_download_arp = arqs[0].url;
    }

    // Prioriza Termo Aditivo mais recente (se existir), depois ARP Inicial
    const aditivos = (arqs || []).filter((a) => a.ehTermoAditivo && a.url).reverse();
    const iniciais = (arqs || []).filter((a) => !a.ehTermoAditivo && a.url);
    for (const ad of aditivos.slice(0, 2)) {
      docsParaAuditar.push({ seqAta: item.seq_ata, url: ad.url, ehTermoAditivo: true });
    }
    for (const ini of iniciais.slice(0, 1)) {
      docsParaAuditar.push({ seqAta: item.seq_ata, url: ini.url, ehTermoAditivo: false });
    }
  }

  if (docsParaAuditar.length === 0) {
    return {
      itemAtualizado: {
        ...item,
        risco_auditoria: Array.from(new Set([...(item.risco_auditoria || []), "sem_pdf"])),
      },
      cacheRow: null,
    };
  }

  // 2. Baixar e extrair texto leve (unpdf) para triagem
  const baixados = await Promise.all(
    docsParaAuditar.map(async (d) => {
      if (options.abortSignal?.aborted) return null;
      const dl = await baixarPdfComTimeout(client, d.url);
      if (!dl) return null;
      const ext = await extrairPaginasTextoUnpdf(dl.buf);
      return { ...d, ...dl, ...ext };
    })
  );
  const validos = baixados.filter((x): x is NonNullable<typeof x> => x !== null);
  if (validos.length === 0) {
    return { itemAtualizado: item, cacheRow: null };
  }

  // 3. Fast Path determinístico unpdf (sem IA) para ARP única sem aditivo/lote
  if (validos.length === 1 && !validos[0].ehTermoAditivo) {
    const fastRow = tentarValidacaoExataLocalUnpdf(
      validos[0].paginas,
      item,
      validos[0].url,
      validos[0].sha256
    );
    if (fastRow) {
      const atualizado = aplicarResultadoAuditoriaNoItem(
        item,
        fastRow,
        baseComparacao,
        modoNormalizacao
      );
      return { itemAtualizado: atualizado, cacheRow: fastRow };
    }
  }

  // 4. Em compras Multi-ARP, ranquear primeiro o PDF que contém CNPJ do fornecedor ou nº do item
  const cnpjFornDig = normalizarDigitos(item.fornecedor_cnpj || item.fornecedor);
  const ordenados = [...validos].sort((a, b) => {
    const score = (x: (typeof validos)[number]): number => {
      if (x.ehTermoAditivo) return 10;
      const dig = normalizarDigitos(x.paginas.join(" "));
      let pts = 0;
      if (cnpjFornDig.length >= 11 && dig.includes(cnpjFornDig)) pts += 5;
      if (x.pareceEscaneado) pts += 1;
      return pts;
    };
    return score(b) - score(a);
  });

  // 5. Auditoria Multimodal com Gemini (Fast -> Pro fallback)
  let melhorRow: CacheAuditoriaPdfRow | null = null;
  for (const doc of ordenados.slice(0, 3)) {
    if (options.abortSignal?.aborted) break;

    let resIa = await executarChamadaGemini({
      nivel: "fast",
      pdfBuf: doc.buf,
      paginasTexto: doc.paginas,
      pareceEscaneado: doc.pareceEscaneado,
      item,
      ehTermoAditivo: doc.ehTermoAditivo,
      abortSignal: options.abortSignal,
    }).catch(() => null);

    if (!resIa) continue;

    // Escalonamento para Pro se confiança < 0.85
    if (
      resIa.resultado.item_encontrado_nesta_arp &&
      resIa.resultado.confianca < 0.85
    ) {
      const resPro = await executarChamadaGemini({
        nivel: "pro",
        pdfBuf: doc.buf,
        paginasTexto: doc.paginas,
        pareceEscaneado: doc.pareceEscaneado,
        item,
        ehTermoAditivo: doc.ehTermoAditivo,
        abortSignal: options.abortSignal,
      }).catch(() => null);
      if (resPro && resPro.resultado.confianca >= resIa.resultado.confianca) {
        resIa = resPro;
      }
    }

    const r = resIa.resultado;
    // Se era um Termo Aditivo apenas de prorrogação (sem reajuste e sem preço), passa para a ARP Inicial seguinte
    if (
      doc.ehTermoAditivo &&
      (!r.eh_termo_aditivo_reajuste || r.valor_unitario_confirmado === null)
    ) {
      continue;
    }

    const rowCandidata: CacheAuditoriaPdfRow = {
      chave_compra: chaveCompra,
      chave_ata: `${chaveCompra}|${doc.seqAta}`,
      numero_item: item.numero_item_lote,
      versao_schema: AUDIT_SCHEMA_VERSION,
      sha256_pdf: doc.sha256,
      url_documento: doc.url,
      eh_termo_aditivo: doc.ehTermoAditivo && r.eh_termo_aditivo_reajuste,
      seq_ata_confirmada: r.item_encontrado_nesta_arp ? doc.seqAta : null,
      numero_arp_oficial: r.numero_arp_oficial,
      numero_pregao_oficial: r.numero_pregao_oficial,
      fornecedor_cnpj_confirmado: r.fornecedor_cnpj_confirmado,
      item_encontrado: r.item_encontrado_nesta_arp,
      eh_lote_global: r.eh_lote_global,
      valor_unitario_pdf: r.valor_unitario_confirmado,
      unidade_medida_pdf: r.unidade_medida_confirmada,
      periodicidade_pdf: r.periodicidade_confirmada,
      meses_periodo: r.meses_periodo,
      quantidade_unidades_no_valor: r.quantidade_unidades_no_valor,
      pagina_evidencia: r.pagina_evidencia,
      trecho_literal: r.trecho_literal,
      fonte_auditoria:
        resIa.nivel === "pro" || resIa.modelId.includes("neon")
          ? "gemini_pro"
          : "gemini_fast",
      modelo_ia: resIa.modelId,
      confianca: r.confianca,
      observacao_auditoria: r.observacao_auditoria,
    };

    if (r.item_encontrado_nesta_arp) {
      melhorRow = rowCandidata;
      break;
    } else if (!melhorRow) {
      melhorRow = rowCandidata;
    }
  }

  if (!melhorRow) {
    return { itemAtualizado: item, cacheRow: null };
  }

  const itemAtualizado = aplicarResultadoAuditoriaNoItem(
    item,
    melhorRow,
    baseComparacao,
    modoNormalizacao
  );
  return { itemAtualizado, cacheRow: melhorRow };
}

/**
 * Hidrata instantaneamente os itens retornados pela Camada 1 com auditorias já salvas no PostgreSQL.
 */
export async function hidratarResultadoComCachePostgres(
  resultado: ResultadoPesquisa
): Promise<ResultadoPesquisa> {
  if (!resultado.itens_candidatos || resultado.itens_candidatos.length === 0) {
    return resultado;
  }
  try {
    const chavesCompra = resultado.itens_candidatos.map(
      (it) => `${it.cnpj_orgao}|${it.ano_compra}|${it.seq_compra}`
    );
    const cacheMap = await buscarCacheAuditoriaPdfLote(
      chavesCompra,
      AUDIT_SCHEMA_VERSION
    );
    if (cacheMap.size === 0) {
      return resultado;
    }

    const baseComp = resultado.base_comparacao_aplicada ?? BASE_COMPARACAO_MENSAL;
    const modoNorm = resultado.modo_normalizacao_aplicado ?? "auto";

    const itensAtualizados = resultado.itens_candidatos.map((it) => {
      const k = `${it.cnpj_orgao}|${it.ano_compra}|${it.seq_compra}|${it.numero_item_lote}`;
      const cached = cacheMap.get(k);
      if (!cached) return it;
      return aplicarResultadoAuditoriaNoItem(it, cached, baseComp, modoNorm);
    });

    return {
      ...resultado,
      itens_candidatos: itensAtualizados,
    };
  } catch {
    // Degradação graciosa se PostgreSQL não estiver configurado/disponível
    return resultado;
  }
}

export async function persistirAuditoriaPdfNoCache(
  row: CacheAuditoriaPdfRow
): Promise<void> {
  try {
    await salvarCacheAuditoriaPdf(row);
  } catch {
    // Não interrompe o fluxo caso o cache falhe
  }
}
