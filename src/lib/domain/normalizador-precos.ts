import type { BaseComparacaoPreco, ModoNormalizacaoPreco } from "@/lib/domain/types";
import {
  BASE_COMPARACAO_ANUAL,
  BASE_COMPARACAO_BRUTO,
  BASE_COMPARACAO_MENSAL,
  MODO_NORMALIZACAO_AUTO,
  MODO_NORMALIZACAO_POSTO,
  MODO_NORMALIZACAO_VEICULO,
  MODO_NORMALIZACAO_DESATIVADO,
} from "@/data/constants";

export {
  formatarDocumentoIdentificacao,
  formatarFornecedorComDocumento,
} from "@/lib/domain/formatters";
export type { DocumentoIdentificacaoFormatado, TipoDocumentoIdentificacao } from "@/lib/domain/formatters";

export type PeriodicidadeDetectada =
  | "mensal"
  | "anual"
  | "plurianual"
  | "diaria"
  | "km"
  | "hora"
  | "global"
  | "indeterminada";

export interface DadosCalculoNormalizacao {
  valorHomologado: number;
  quantidadeHomologada?: number;
  descricaoItem: string;
  informacaoComplementar?: string;
  unidadeMedidaItem?: string;
  quantidadeItem?: number;
  modoNormalizacao: ModoNormalizacaoPreco;
  baseComparacao?: BaseComparacaoPreco;
}

export interface ResultadoCalculoNormalizacao {
  valorNormalizado: number;
  valorOriginal: number;
  unidadeOriginal?: string;
  unidadeReferencia: string;
  formula: string;
  normalizado: boolean;
  quantitativoDetectado: number | null;
  mesesDetectados: number;
  quantitativoStatus?: string;
  ehLoteGlobal?: boolean;
  unidadeIncompativel?: boolean;
  requerQuarentena?: boolean;
  motivoQuarentena?: string;
  periodicidadeDetectada?: PeriodicidadeDetectada;
}

/**
 * Remove acentos e converte string para caixa baixa para matching resiliente
 */
export function removerAcentos(texto: string): string {
  if (!texto) return "";
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Formata valores numéricos para o padrão de moeda Real (BRL)
 * Substitui espaços não-quebráveis (\u00a0) por espaço regular
 */
export function formatarBRL(valor: number): string {
  return valor
    .toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    .replace(/\u00a0/g, " ");
}

const NUMEROS_EXTENSO_SIMPLES: Record<string, number> = {
  zero: 0,
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  quatorze: 14,
  catorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezessete: 17,
  dezoito: 18,
  dezenove: 19,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
  cem: 100,
  cento: 100,
};

function converterExtensoParaNumero(termo: string): number | null {
  if (!termo) return null;
  const t = termo.trim().toLowerCase();
  if (NUMEROS_EXTENSO_SIMPLES[t] !== undefined) {
    return NUMEROS_EXTENSO_SIMPLES[t];
  }
  // Suporte a "vinte e um", "vinte e dois", "trinta e cinco", etc.
  const partes = t.split(/\s+e\s+/);
  if (partes.length === 2) {
    const d = NUMEROS_EXTENSO_SIMPLES[partes[0]];
    const u = NUMEROS_EXTENSO_SIMPLES[partes[1]];
    if (d !== undefined && u !== undefined) {
      return d + u;
    }
  }
  return null;
}

/**
 * Detecta automaticamente o modo sugerido de normalização com base na descrição
 */
export function detectarModoNormalizacaoSugerido(descricao: string): ModoNormalizacaoPreco {
  if (!descricao || typeof descricao !== "string") {
    return MODO_NORMALIZACAO_DESATIVADO;
  }

  const s = removerAcentos(descricao);

  // Termos prioritários de veículos / locação de frota
  const padroesVeiculo = [
    /\blocacao\s+de\s+(?:veiculos?|frota|automoveis?|carros?|vans?|caminhonetes?|picapes?|viaturas?|motos?|motocicletas?)\b/,
    /\baluguel\s+de\s+(?:veiculos?|frota|automoveis?|carros?|vans?|caminhonetes?|picapes?|viaturas?|motos?|motocicletas?)\b/,
    /\b(?:veiculos?|automoveis?)\s+tipo\s+(?:hatch|sedan|suv|picape|utilitario)\b/,
    /\b(?:locacao|aluguel)\s+(?:mensal\s+)?de\s+(?:veiculo|veiculos)\b/,
    /\b(?:hatch|sedan|suv|caminhonete|picape|pick-?up)\b/,
    /\b(?:aluguel|locacao)\s+de\s+van\b/,
    /\blocacao\s+de\s+viaturas?\b/,
  ];

  for (const reg of padroesVeiculo) {
    if (reg.test(s)) {
      return MODO_NORMALIZACAO_VEICULO;
    }
  }

  // Termos de postos de trabalho / dedicação exclusiva de mão de obra
  const padroesPosto = [
    /\bvigilancia\b/,
    /\bvigilante\b/,
    /\bvigia\b/,
    /\bseguranca\s+patrimonial\b/,
    /\bportaria\b/,
    /\bporteiro\b/,
    /\brecepcao\b/,
    /\brecepcionista\b/,
    /\blimpeza\b/,
    /\bservicos?\s+gerais\b/,
    /\basseio\s+e\s+conservacao\b/,
    /\bmotorista\b/,
    /\btelefonista\b/,
    /\bcopeir[ao]\b/,
    /\bjardineir[ao]\b/,
    /\bmanutencao\s+predial\b/,
    /\bposto\s+de\s+(?:servico|trabalho)\b/,
    /\bpostos?\s+de\s+(?:vigilancia|portaria|recepcao|limpeza)\b/,
  ];

  for (const reg of padroesPosto) {
    if (reg.test(s)) {
      return MODO_NORMALIZACAO_POSTO;
    }
  }

  return MODO_NORMALIZACAO_DESATIVADO;
}

/**
 * Extrai quantitativo numérico (dígitos ou por extenso) a partir do texto
 */
export function extrairQuantitativoUnidades(
  texto: string,
  modo: ModoNormalizacaoPreco
): number | null {
  if (!texto || typeof texto !== "string") {
    return null;
  }

  if (modo === MODO_NORMALIZACAO_DESATIVADO) {
    return null;
  }

  let modoEfetivo = modo;
  if (modo === MODO_NORMALIZACAO_AUTO) {
    modoEfetivo = detectarModoNormalizacaoSugerido(texto);
    if (modoEfetivo === MODO_NORMALIZACAO_DESATIVADO) {
      return null;
    }
  }

  const s = removerAcentos(texto);

  const substantivosPosto =
    "(?:postos?|vigilantes?|vigias?|porteiros?|recepcionistas?|motoristas?|colaboradores?|profissionais?|agentes?|atendentes?|auxiliares?|copeir[ao]s?|operadores?|trabalhadores?|serventes?|funcionarios?|homens|pessoas)";

  const substantivosVeiculo =
    "(?:veiculos?|automoveis?|carros?|viaturas?|vans?|picapes?|pick-?ups?|caminhonetes?|motocicletas?|motos?|onibus|micro-?onibus|caminhoes|ambulancias?|unidades?)";

  const substantivos =
    modoEfetivo === MODO_NORMALIZACAO_POSTO ? substantivosPosto : substantivosVeiculo;

  // Padrão 1: Notação com dois-pontos ou igual (ex: "Postos: 4", "Veículos: 05")
  const regDoisPontos = new RegExp(`\\b${substantivos}\\s*[:=]\\s*(\\d+)`, "i");
  const mDoisPontos = s.match(regDoisPontos);
  if (mDoisPontos) {
    const val = parseInt(mDoisPontos[1], 10);
    if (val > 0) return val;
  }

  // Padrão 2: Quantitativo / total de (ex: "Total de 8 postos", "Quantitativo: 10 veículos")
  const regTotal = new RegExp(
    `\\b(?:quantitativo|quantidade|total)\\s*(?:de)?\\s*[:=]?\\s*(\\d+)\\s*(?:unidades?\\s+de\\s+)?${substantivos}`,
    "i"
  );
  const mTotal = s.match(regTotal);
  if (mTotal) {
    const val = parseInt(mTotal[1], 10);
    if (val > 0) return val;
  }

  // Padrão 3: Dígitos antes do substantivo, com opcional número por extenso entre parênteses
  const regDigitos = new RegExp(
    `\\b(\\d+)\\s*(?:\\([a-z\\s]+\\)\\s*)?(?:unidades?\\s+(?:de\\s+)?)?${substantivos}\\b`,
    "i"
  );
  const mDigitos = s.match(regDigitos);
  if (mDigitos) {
    const val = parseInt(mDigitos[1], 10);
    if (val > 0) return val;
  }

  // Padrão 4: Numeral por extenso antes do substantivo, com opcional dígito entre parênteses
  const regExtenso = new RegExp(
    `\\b([a-z]+(?:\\s+e\\s+[a-z]+)?)\\s*(?:\\(\\s*(\\d+)\\s*\\)\\s*)?(?:unidades?\\s+(?:de\\s+)?)?${substantivos}\\b`,
    "gi"
  );
  for (const mExtenso of s.matchAll(regExtenso)) {
    if (mExtenso[2]) {
      const val = parseInt(mExtenso[2], 10);
      if (val > 0) return val;
    }
    const valExtenso = converterExtensoParaNumero(mExtenso[1]);
    if (valExtenso !== null && valExtenso > 0) {
      return valExtenso;
    }
  }

  // Padrão 5: "com N postos", "para N veículos", "de N postos"
  const regCompostos = new RegExp(
    `\\b(?:com|para|de|contendo)\\s+(\\d+|[a-z]+(?:\\s+e\\s+[a-z]+)?)\\s*(?:unidades?\\s+de\\s+)?${substantivos}\\b`,
    "gi"
  );
  for (const mCompostos of s.matchAll(regCompostos)) {
    const numStr = mCompostos[1];
    if (/^\d+$/.test(numStr)) {
      const val = parseInt(numStr, 10);
      if (val > 0) return val;
    } else {
      const valExtenso = converterExtensoParaNumero(numStr);
      if (valExtenso !== null && valExtenso > 0) {
        return valExtenso;
      }
    }
  }

  return null;
}

function limparUnidadeMedida(unidadeMedida?: string): string {
  if (!unidadeMedida) return "";
  return removerAcentos(unidadeMedida)
    .replace(/\s+/g, " ")
    .trim();
}

function ehUnidadeCompostaMensal(uNorm: string): boolean {
  if (!uNorm) return false;
  return (
    /(?:posto|veiculo|ve|automovel|carro)\s*[\/\-x*]\s*mes\b/.test(uNorm) ||
    /\bmes\s*[\/\-x*]\s*(?:posto|veiculo|ve|automovel|carro)/.test(uNorm) ||
    /\bmensal\s*[\/\-x*]\s*(?:posto|veiculo|ve)/.test(uNorm) ||
    /\b(?:posto|veiculo)\s+mes\b/.test(uNorm)
  );
}

function ehUnidadeMensalSimples(uNorm: string): boolean {
  if (!uNorm) return false;
  if (ehUnidadeCompostaMensal(uNorm)) return true;
  return (
    uNorm === "mes" ||
    uNorm === "meses" ||
    uNorm === "mensal" ||
    uNorm === "mensalidade" ||
    uNorm === "m" ||
    uNorm.startsWith("mes/") ||
    uNorm.startsWith("mes-") ||
    uNorm.startsWith("mes x") ||
    uNorm.includes("/mes") ||
    uNorm.includes("-mes")
  );
}

function detectarUnidadeIncompativel(uNorm: string): {
  incompativel: boolean;
  tipo?: "diaria" | "km" | "hora";
  rotulo?: string;
} {
  if (!uNorm) return { incompativel: false };
  if (/^(?:diaria|diarias|dia|dias|veiculo\/dia|posto\/dia|dia\/veiculo)$/.test(uNorm) || /\bdiarias?\b/.test(uNorm)) {
    return { incompativel: true, tipo: "diaria", rotulo: "Diária/Dia" };
  }
  if (/^(?:km|quilometro|quilometros|quilometragem)$/.test(uNorm) || /\bkm\s+rodado\b/.test(uNorm)) {
    return { incompativel: true, tipo: "km", rotulo: "Quilômetro (KM)" };
  }
  if (/^(?:hora|horas|hr|hrs|h|homem-hora|hora\/posto|hora\/veiculo)$/.test(uNorm)) {
    return { incompativel: true, tipo: "hora", rotulo: "Hora" };
  }
  return { incompativel: false };
}

/**
 * Detecta a quantidade de meses do período contratual.
 * SALVAGUARDA CRÍTICA: Se a unidade for "Mês"/"Meses"/"Mensal" ou composta ("MÊS X VEÍCULO"),
 * NUNCA divide por 12 (retorna 1).
 */
export function detectarMesesPeriodo(
  texto: string,
  unidadeMedida?: string,
  quantidadeItem?: number
): number {
  const u = limparUnidadeMedida(unidadeMedida);

  if (u) {
    // 1. Salvaguarda mensal rigorosa: faturamento mensal ou composto -> divisor 1
    if (ehUnidadeMensalSimples(u)) {
      return 1;
    }

    // 2. Unidade de medida expressamente anual
    const ehAnual =
      u === "ano" ||
      u === "anos" ||
      u === "anual" ||
      u === "anualidade" ||
      u === "exercicio" ||
      u === "exercicio anual";

    if (ehAnual) {
      return 12;
    }
  }

  // 3. Inspeção textual de indicação expressa de montante / contrato global anual ou plurianual
  const t = removerAcentos(texto || "");
  const padroesAnual = [
    /\bvalor\s+(?:global\s+)?anual\b/,
    /\bmontante\s+(?:global\s+)?anual\b/,
    /\bcontrato\s+anual\b/,
    /\bestimativa\s+anual\b/,
    /\bglobal\s+anual\b/,
    /\bexercicio\s+anual\b/,
    /\bpor\s+ano\b/,
    /\bperiodo\s+(?:de\s+)?12\s+meses\b/,
    /\bvigencia\s+(?:de\s+)?12\s+meses\b/,
    /\b(?:12|doze)\s+meses\b.*?\b(?:global|anual|total)\b/,
    /\b(?:global|anual|total)\b.*?\b(?:12|doze)\s+meses\b/,
  ];

  for (const reg of padroesAnual) {
    if (reg.test(t)) {
      return 12;
    }
  }

  // 4. Periodicidades plurianuais (24, 30, 36, 48, 60 meses) somente quando quantidadeItem <= 1 (ou undefined)
  if (quantidadeItem === undefined || quantidadeItem <= 1) {
    const ehUnidadeGlobalOuIndefinida =
      !u ||
      /^(?:lote|grupo|global|servico|servicos|sv|unidade|un|unid|contrato|conjunto)$/.test(u);
    if (ehUnidadeGlobalOuIndefinida) {
      const mPluri = t.match(
        /\b(?:valor|montante|contrato|periodo|vigencia|prazo|global|total)[^.!?;]{0,40}\b(24|30|36|48|60)\s*meses\b|\b(24|30|36|48|60)\s*meses\b[^.!?;]{0,40}\b(?:global|total|contrato)\b/
      );
      if (mPluri) {
        const mesesNum = Number(mPluri[1] || mPluri[2]);
        if ([24, 30, 36, 48, 60].includes(mesesNum)) {
          return mesesNum;
        }
      }
    }
  }

  // Padrão default: mensal ou unitário
  return 1;
}

/**
 * Calcula o preço unitário normalizado com salvaguardas contra dupla divisão,
 * detecção de lote global/unidade incompatível e suporte à base de comparação (Mensal/Anual/Bruto).
 */
export function calcularPrecoNormalizado(
  dados: DadosCalculoNormalizacao
): ResultadoCalculoNormalizacao {
  const {
    valorHomologado,
    quantidadeHomologada,
    descricaoItem,
    informacaoComplementar,
    unidadeMedidaItem,
    quantidadeItem,
    modoNormalizacao,
    baseComparacao = BASE_COMPARACAO_MENSAL,
  } = dados;

  const textoCompleto = `${descricaoItem || ""} ${informacaoComplementar || ""}`.trim();
  const uNorm = limparUnidadeMedida(unidadeMedidaItem);

  // 1. Resolver modo efetivo
  const modoEfetivo: ModoNormalizacaoPreco =
    modoNormalizacao === MODO_NORMALIZACAO_AUTO
      ? detectarModoNormalizacaoSugerido(textoCompleto)
      : modoNormalizacao;

  // 2. Modo desativado ou Base Bruta -> preserva valor nominal da ARP
  if (modoEfetivo === MODO_NORMALIZACAO_DESATIVADO || baseComparacao === BASE_COMPARACAO_BRUTO) {
    return {
      valorNormalizado: valorHomologado,
      valorOriginal: valorHomologado,
      unidadeOriginal: unidadeMedidaItem || "não informado",
      unidadeReferencia: "R$",
      formula: "",
      normalizado: false,
      quantitativoDetectado: null,
      mesesDetectados: 1,
      periodicidadeDetectada: ehUnidadeMensalSimples(uNorm) ? "mensal" : "indeterminada",
    };
  }

  const sufixoUnidade = modoEfetivo === MODO_NORMALIZACAO_POSTO ? "posto" : "veículo";
  const nomeUnidadePlural = modoEfetivo === MODO_NORMALIZACAO_POSTO ? "postos" : "veículos";
  const ehBaseAnual = baseComparacao === BASE_COMPARACAO_ANUAL;
  const unidadeRef = ehBaseAnual
    ? `R$/ano/${sufixoUnidade}`
    : `R$/mês/${sufixoUnidade}`;

  // 3. Verificar unidade incompatível (Diária, KM, Hora) — nunca fabricar conversão por 30 dias/etc.
  const incomp = detectarUnidadeIncompativel(uNorm);
  if (incomp.incompativel) {
    return {
      valorNormalizado: valorHomologado,
      valorOriginal: valorHomologado,
      unidadeOriginal: unidadeMedidaItem || "não informado",
      unidadeReferencia: unidadeRef,
      formula: "",
      normalizado: false,
      quantitativoDetectado: null,
      mesesDetectados: 1,
      unidadeIncompativel: true,
      requerQuarentena: true,
      periodicidadeDetectada: incomp.tipo,
      motivoQuarentena: `Unidade da ARP (${unidadeMedidaItem || incomp.rotulo}) incompatível com base ${ehBaseAnual ? "anual" : "mensal"} — isolado em Quarentena para conferência`,
    };
  }

  // 4. Extrair quantitativo de unidades e periodicidade em meses
  const quantitativo = extrairQuantitativoUnidades(textoCompleto, modoEfetivo);
  const meses = detectarMesesPeriodo(textoCompleto, unidadeMedidaItem, quantidadeItem);
  const periodicidadeDetectada: PeriodicidadeDetectada =
    meses === 12
      ? "anual"
      : meses > 12
      ? "plurianual"
      : ehUnidadeMensalSimples(uNorm)
      ? "mensal"
      : "indeterminada";

  // 5. Salvaguardas contra dupla divisão de unidades
  let divisorUnidades = quantitativo ?? 1;

  const unidadeJaEhPosto =
    modoEfetivo === MODO_NORMALIZACAO_POSTO &&
    /^(?:posto|postos|vigilante|vigilantes|porteiro|porteiros|agente|agentes|vigia|vigias)$/.test(
      uNorm
    );

  const unidadeJaEhVeiculo =
    modoEfetivo === MODO_NORMALIZACAO_VEICULO &&
    /^(?:veiculo|veiculos|automovel|automoveis|carro|carros|viatura|viaturas|van|vans|caminhonete|caminhonetes)$/.test(
      uNorm
    );

  const unidadeJaEhComposta = ehUnidadeCompostaMensal(uNorm);

  if (unidadeJaEhPosto || unidadeJaEhVeiculo || unidadeJaEhComposta) {
    divisorUnidades = 1;
  }

  // Salvaguarda B: quantidadeItem/quantidadeHomologada == N OU representa N × meses (ex.: 5 veículos × 12 meses = 60)
  if (quantitativo !== null && quantitativo > 1) {
    const ehMultiploAnualOuContrato = (q?: number): boolean => {
      if (q === undefined || !Number.isFinite(q) || q <= 0) return false;
      if (q === quantitativo) return true;
      if (q >= 12 && q % quantitativo === 0) return true;
      if (ehUnidadeMensalSimples(uNorm) && q >= quantitativo * 6) return true;
      return false;
    };

    if (ehMultiploAnualOuContrato(quantidadeItem) || ehMultiploAnualOuContrato(quantidadeHomologada)) {
      divisorUnidades = 1;
    }
  }

  if (quantitativo === 1) {
    divisorUnidades = 1;
  }

  // 6. Divisor para chegar à base mensal unitária
  const divisorParaMensal = divisorUnidades * meses;

  // Caso base anual e já está anualizado (meses === 12 e divisorUnidades === 1) -> preserva valor anual sem dividir e multiplicar
  if (ehBaseAnual && meses === 12 && divisorUnidades === 1) {
    return {
      valorNormalizado: valorHomologado,
      valorOriginal: valorHomologado,
      unidadeOriginal: unidadeMedidaItem || "não informado",
      unidadeReferencia: unidadeRef,
      formula: "",
      normalizado: false,
      quantitativoDetectado: quantitativo,
      mesesDetectados: meses,
      quantitativoStatus: quantitativo === null ? "não informado" : undefined,
      periodicidadeDetectada,
    };
  }

  // 7. Cálculo para base mensal (ou intermediário mensal quando base = anual)
  let valorMensalUnitario = valorHomologado;
  let houveNormalizacao = false;
  let formula = "";

  const strOriginal = formatarBRL(valorHomologado);

  if (divisorParaMensal > 1) {
    valorMensalUnitario = Math.round((valorHomologado / divisorParaMensal) * 100) / 100;
    houveNormalizacao = true;
    const strMensal = formatarBRL(valorMensalUnitario);
    if (meses > 1 && divisorUnidades > 1) {
      formula = `${strOriginal} ÷ (${meses} m × ${divisorUnidades} ${nomeUnidadePlural}) = ${strMensal}/mês/${sufixoUnidade}`;
    } else if (divisorUnidades > 1) {
      formula = `${strOriginal} ÷ ${divisorUnidades} ${nomeUnidadePlural} = ${strMensal}/mês/${sufixoUnidade}`;
    } else if (meses > 1) {
      formula = `${strOriginal} ÷ ${meses} m = ${strMensal}/mês/${sufixoUnidade}`;
    }
  }

  let valorFinal = valorMensalUnitario;
  if (ehBaseAnual) {
    valorFinal = Math.round(valorMensalUnitario * 12 * 100) / 100;
    const strAnual = formatarBRL(valorFinal);
    if (houveNormalizacao) {
      formula = `${formula} × 12 m = ${strAnual}/ano/${sufixoUnidade}`;
    } else {
      formula = `${strOriginal}/mês × 12 m = ${strAnual}/ano/${sufixoUnidade}`;
      houveNormalizacao = true;
    }
  }

  // 8. Detecção rigorosa de Lote Global / Preço Agrupado não decomponível pela API
  const textoNorm = removerAcentos(textoCompleto);
  const unidadeIndicaLote = /^(?:lote|grupo|global|conjunto)$/.test(uNorm);
  const unidadeGenericaComQtdUm =
    (!uNorm || /^(?:unidade|un|unid|servico|servicos|sv)$/.test(uNorm)) &&
    (quantidadeItem === undefined || quantidadeItem <= 1);
  const textoIndicaLoteOuVariosItens =
    /\blote\s*\d+\b/.test(textoNorm) ||
    /\bgrupo\s*\d+\b/.test(textoNorm) ||
    /\bvalor\s+global\b/.test(textoNorm);
  const valorSuspeitoMuitoAlto =
    (modoEfetivo === MODO_NORMALIZACAO_VEICULO && valorMensalUnitario > 100000) ||
    (modoEfetivo === MODO_NORMALIZACAO_POSTO && valorMensalUnitario > 200000);

  const ehLoteGlobal =
    !houveNormalizacao &&
    (unidadeIndicaLote ||
      (unidadeGenericaComQtdUm && (textoIndicaLoteOuVariosItens || valorSuspeitoMuitoAlto)));

  if (ehLoteGlobal) {
    return {
      valorNormalizado: valorFinal,
      valorOriginal: valorHomologado,
      unidadeOriginal: unidadeMedidaItem || "não informado",
      unidadeReferencia: unidadeRef,
      formula: "",
      normalizado: false,
      quantitativoDetectado: quantitativo,
      mesesDetectados: meses,
      quantitativoStatus: quantitativo === null ? "não informado" : undefined,
      ehLoteGlobal: true,
      requerQuarentena: true,
      periodicidadeDetectada: "global",
      motivoQuarentena:
        "Lote global ou valor agrupado sem detalhamento unitário na API — requer auditoria no PDF da ARP",
    };
  }

  return {
    valorNormalizado: valorFinal,
    valorOriginal: valorHomologado,
    unidadeOriginal: unidadeMedidaItem || "não informado",
    unidadeReferencia: unidadeRef,
    formula,
    normalizado: houveNormalizacao,
    quantitativoDetectado: quantitativo,
    mesesDetectados: meses,
    quantitativoStatus: quantitativo === null ? "não informado" : undefined,
    ehLoteGlobal: false,
    unidadeIncompativel: false,
    requerQuarentena: false,
    periodicidadeDetectada,
  };
}
