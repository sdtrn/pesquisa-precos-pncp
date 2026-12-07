import { TOP_N_ITENS_JANELA } from "@/data/constants";
import type { CriterioClassificacao, ItemCandidato, NivelAderencia } from "@/lib/domain/types";

/**
 * Retorna os itens classificados e ordenados (por padrão sem limite de quantidade,
 * excluindo itens em Quarentena CGM a menos que `incluirQuarentena = true`).
 * Deduplica apenas itens idênticos pelo conjunto (CNPJ, ARP, Número do Item/Lote).
 * Quando o critério é 'menor_preco', ordena de forma crescente pelo menor valor unitário normalizado.
 * Quando o critério é 'maior_desconto', ordena de forma decrescente pela maior taxa.
 */
export function selecionarTodosItensOrdenados(
  itensCandidatos: ItemCandidato[],
  incluirRevisaoB = false,
  limite = TOP_N_ITENS_JANELA,
  criterioClassificacao?: CriterioClassificacao,
  incluirQuarentena = false
): ItemCandidato[] {
  const permitidos = new Set<NivelAderencia>(
    incluirRevisaoB ? ["A", "B"] : ["A"]
  );
  const filtrados = itensCandidatos.filter(
    (it) =>
      permitidos.has(it.aderencia) &&
      (incluirQuarentena || it.quarentena !== true)
  );

  const ehDesconto = criterioClassificacao === "maior_desconto";
  const ordenados = [...filtrados].sort((a, b) => {
    return ehDesconto
      ? b.valor_unitario - a.valor_unitario
      : a.valor_unitario - b.valor_unitario;
  });

  const vistos = new Set<string>();
  const unicos: ItemCandidato[] = [];

  for (const it of ordenados) {
    const chaveItem = `${it.cnpj_orgao}|${it.numero_arp_licitacao}|${it.numero_item_lote}`;
    if (!vistos.has(chaveItem)) {
      vistos.add(chaveItem);
      unicos.push(it);
    }
  }

  return typeof limite === "number" && Number.isFinite(limite)
    ? unicos.slice(0, limite)
    : unicos;
}

/**
 * Retorna os itens isolados em Quarentena CGM para revisão ou auditoria em PDF.
 */
export function selecionarItensQuarentena(
  itensCandidatos: ItemCandidato[],
  incluirRevisaoB = true
): ItemCandidato[] {
  const permitidos = new Set<NivelAderencia>(
    incluirRevisaoB ? ["A", "B"] : ["A"]
  );
  return itensCandidatos.filter(
    (it) => permitidos.has(it.aderencia) && it.quarentena === true
  );
}

/** Aliases mantidos para retrocompatibilidade com testes e importações existentes. */
export const selecionarTop40Menores = selecionarTodosItensOrdenados;
export const selecionarTop20Menores = selecionarTodosItensOrdenados;
