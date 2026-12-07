import { describe, it } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { gerarPlanilhaXlsx } from "../../src/lib/export/exporter-xlsx.ts";
import { gerarCsvConsolidado, HEADERS_CSV } from "../../src/lib/export/exporter-csv.ts";
import { gerarRelatorioPdfA4 } from "../../src/lib/export/exporter-pdf.ts";
import type { ItemCandidato, ResultadoPesquisa } from "../../src/lib/domain/types.ts";

function criarItemAuditadoMock(overrides: Partial<ItemCandidato> = {}): ItemCandidato {
  return {
    descricao_objeto: "Locação mensal de veículo tipo sedan",
    valor_unitario: 3200,
    valor_original: 38400,
    valor_api_pncp: 2950,
    valor_pdf_arp: 3200,
    divergencia_api_pdf: true,
    status_validacao_cgm: "corrigido_pdf",
    evidencia_pdf: {
      fonte: "gemini_fast",
      pagina: 3,
      trecho: "Valor anual reajustado para R$ 38.400,00",
      eh_termo_aditivo: true,
    },
    formula_normalizacao: "PDF pág. 3: R$ 38.400,00 ÷ 12 m = R$ 3.200,00/mês/veículo",
    unidade_referencia: "R$/mês/veículo",
    normalizado: true,
    quantitativo_previsto_arp: "12 Mês",
    quantidade_numerica_str: "12",
    unidade_fornecimento: "Mês",
    numero_arp_licitacao: "ARP nº 001/2026 — Pregão Eletrônico nº PCE 1/2026",
    id_ata_r6: "11407443000118-1-000023/2026-000001",
    orgao_gerenciador_uf: "Prefeitura Teste/SC",
    orgao_nome: "Prefeitura Teste",
    uf: "SC",
    municipio_nome: "Ituporanga",
    codigo_ibge: "4208500",
    fornecedor: "RX LOCADORA (14.164.110/0001-01)",
    numero_item_lote: "1",
    data_assinatura: "30/04/2026",
    vigencia_ata: "30/04/2026 a 30/04/2027",
    data_fim_vigencia: "30/04/2027",
    situacao_ata: "Vigente",
    esfera: "Municipal",
    tipo_orgao: "Saúde",
    cnpj_orgao: "11407443000118",
    ano_compra: "2026",
    seq_compra: "23",
    seq_ata: "1",
    link_ata_pncp: "https://pncp.gov.br/app/atas/11407443000118/2026/23/1",
    aderencia: "A",
    detalhe_aderencia: "Atende aos requisitos",
    orgao_atende_validade: "Sim",
    data_hora_consulta: "07/12/2026 12:00:00",
    escopo_escolhido: "Todos os órgãos do Brasil",
    status_escolhido: "Vigentes",
    periodo_aplicado: "Vigência: sem início a sem fim",
    termos_usados: "locacao veiculo sedan",
    ...overrides,
  };
}

describe("Exportadores CGM — Trilha de Auditoria API × PDF", () => {
  it("CSV inclui status_validacao_cgm, valor_api_pncp e evidencia_pdf preservando alinhamento", () => {
    const it = criarItemAuditadoMock();
    assert.ok(HEADERS_CSV.includes("status_validacao_cgm"));
    assert.ok(HEADERS_CSV.includes("valor_api_pncp"));
    assert.ok(HEADERS_CSV.includes("evidencia_pdf"));

    const csv = gerarCsvConsolidado([it], "menor_preco");
    const linhas = csv.split("\r\n");
    const colsCab = linhas[0].replace(/^\uFEFF/, "").split(";");
    const colsItem = linhas[1].split(";");
    const colsMedia = linhas[2].split(";");

    assert.equal(colsItem.length, colsCab.length);
    assert.equal(colsMedia.length, colsCab.length);
    assert.ok(linhas[1].includes("corrigido_pdf"));
    assert.ok(linhas[1].includes("2.950,00"));
    assert.ok(linhas[1].includes("Pág. 3"));
  });

  it("XLSX preserva Planilha_Consolidada e registra trilha CGM em Memoria_de_Pesquisa", async () => {
    const it = criarItemAuditadoMock();
    const bytes = await gerarPlanilhaXlsx([it], [it], [0], [], "menor_preco", "R$/mês/veículo");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer as ArrayBuffer);

    const ws1 = wb.getWorksheet("Planilha_Consolidada")!;
    assert.equal(Number(ws1.getCell("B2").value), 3200);
    assert.deepEqual(ws1.getCell("B3").value, { formula: "AVERAGE(B2:B2)" });

    const ws2 = wb.getWorksheet("Memoria_de_Pesquisa")!;
    const row1: unknown[] = [];
    ws2.eachRow((r, rowNum) => {
      if (rowNum === 1) {
        r.eachCell((c) => row1.push(c.value));
      }
    });
    assert.ok(row1.includes("Status Validação CGM"));
    assert.ok(row1.includes("Valor API PNCP (R$)"));
    assert.ok(row1.includes("Evidência / Página PDF"));
  });

  it("PDF A4 inclui bloco de Auditoria CGM e selo de evidência do item", async () => {
    const it = criarItemAuditadoMock();
    const resMock: Partial<ResultadoPesquisa> = {
      momento_consulta: "07/12/2026 12:00:00",
      escopo_orgaos: "Todos os órgãos do Brasil",
      status_ata: "Vigentes",
      periodo_aplicado_str: "Vigência: sem início a sem fim",
      termos_busca: ["locacao veiculo sedan"],
      requisitos: [],
      total_atas_encontradas: 1,
      atas_validas_escopo_periodo: 1,
      total_itens_avaliados: 1,
      conferencias_status_api: [],
      descartados: [],
      modo_normalizacao_aplicado: "veiculo_mes",
      unidade_referencia_padrao: "R$/mês/veículo",
    };

    const bytes = await gerarRelatorioPdfA4(resMock as ResultadoPesquisa, [it]);
    const txt = Buffer.from(bytes).toString("latin1");
    assert.ok(txt.startsWith("%PDF-"));
    assert.ok(txt.includes("Auditoria CGM") || txt.includes("Corrigido pelo PDF"));
  });
});
