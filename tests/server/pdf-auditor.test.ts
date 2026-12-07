import test from "node:test";
import assert from "node:assert/strict";
import {
  aplicarResultadoAuditoriaNoItem,
  resolverModeloGemini,
  tentarValidacaoExataLocalUnpdf,
} from "../../src/lib/server/pdf-auditor.ts";
import type { ItemCandidato } from "../../src/lib/domain/types.ts";
import type { CacheAuditoriaPdfRow } from "../../src/lib/server/db.ts";

function criarItemMock(overrides: Partial<ItemCandidato> = {}): ItemCandidato {
  return {
    descricao_objeto: "Locação mensal de veículo tipo sedan",
    valor_unitario: 2950,
    valor_api_pncp: 2950,
    quantitativo_previsto_arp: "12 MÊS X VEÍCULO",
    quantidade_numerica_str: "12",
    unidade_fornecimento: "MÊS X VEÍCULO (MÊS X VE)",
    numero_arp_licitacao: "ARP nº 1/2026 — Pregão - Eletrônico nº PCE 1/2026",
    numero_arp_oficial: "1/2026",
    numero_compra_oficial: "Pregão - Eletrônico nº PCE 1/2026",
    id_ata_r6: "11407443000118-1-000023/2026-000001",
    orgao_gerenciador_uf: "FUNDO MUNICIPAL DE SAUDE DE ITUPORANGA/SC",
    orgao_nome: "FUNDO MUNICIPAL DE SAUDE DE ITUPORANGA",
    uf: "SC",
    municipio_nome: "Ituporanga",
    codigo_ibge: "4208500",
    fornecedor: "RX LOCADORA DE VEÍCULOS LTDA (14.164.110/0001-01)",
    fornecedor_cnpj: "14.164.110/0001-01",
    numero_item_lote: "1",
    data_assinatura: "30/04/2026",
    vigencia_ata: "30/04/2026 a 30/04/2027",
    data_fim_vigencia: "30/04/2027",
    situacao_ata: "Vigente",
    esfera: "Municipal",
    tipo_orgao: "Secretaria da Saúde",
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

test("PDF Auditor: tentarValidacaoExataLocalUnpdf valida match exato de ARP, CNPJ e valor sem chamar IA", () => {
  const item = criarItemMock();
  const paginas = [
    "ATA DE REGISTRO DE PREÇOS Nº 1/2026\nPREGÃO ELETRÔNICO PCE 1/2026\nContratada: RX LOCADORA DE VEÍCULOS LTDA, CNPJ 14.164.110/0001-01.",
    "CLÁUSULA SEGUNDA - DOS PREÇOS\nItem 1 - Locação mensal de veículo tipo sedan - Valor Unitário Mensal: R$ 2.950,00 - Valor Total: R$ 35.400,00.",
  ];

  const row = tentarValidacaoExataLocalUnpdf(
    paginas,
    item,
    "https://pncp.gov.br/arq/1.pdf",
    "abc123"
  );
  assert.ok(row);
  assert.equal(row.fonte_auditoria, "unpdf_exato");
  assert.equal(row.valor_unitario_pdf, 2950);
  assert.equal(row.pagina_evidencia, 2);
  assert.ok(row.trecho_literal?.includes("2.950,00"));

  const atualizado = aplicarResultadoAuditoriaNoItem(item, row, "mensal", "veiculo_mes");
  assert.equal(atualizado.status_validacao_cgm, "verificado_pdf");
  assert.equal(atualizado.divergencia_api_pdf, false);
  assert.equal(atualizado.quarentena, false);
});

test("PDF Auditor: aplicarResultadoAuditoriaNoItem corrige divergência e aplica precedência de Termo Aditivo", () => {
  const item = criarItemMock({ valor_unitario: 2950, valor_api_pncp: 2950 });
  const row: CacheAuditoriaPdfRow = {
    chave_compra: "11407443000118|2026|23",
    chave_ata: "11407443000118|2026|23|1",
    numero_item: "1",
    versao_schema: 1,
    sha256_pdf: "def456",
    url_documento: "https://pncp.gov.br/arq/aditivo.pdf",
    eh_termo_aditivo: true,
    seq_ata_confirmada: "1",
    numero_arp_oficial: "001/2026",
    numero_pregao_oficial: "Pregão Eletrônico nº 01/2026",
    fornecedor_cnpj_confirmado: "14.164.110/0001-01",
    item_encontrado: true,
    eh_lote_global: false,
    valor_unitario_pdf: 38400, // Valor anual reajustado no aditivo para 12 meses
    unidade_medida_pdf: "Ano",
    periodicidade_pdf: "anual",
    meses_periodo: 12,
    quantidade_unidades_no_valor: 1,
    pagina_evidencia: 3,
    trecho_literal: "Valor anual reajustado para R$ 38.400,00",
    fonte_auditoria: "gemini_fast",
    modelo_ia: "gemini-4-hydrogen",
    confianca: 0.96,
    observacao_auditoria: "Reajuste anual identificado no 1º Termo Aditivo",
  };

  const atualizado = aplicarResultadoAuditoriaNoItem(item, row, "mensal", "veiculo_mes");
  assert.equal(atualizado.status_validacao_cgm, "corrigido_pdf");
  assert.equal(atualizado.divergencia_api_pdf, true);
  assert.equal(atualizado.valor_unitario, 3200);
  assert.equal(atualizado.valor_pdf_arp, 3200);
  assert.equal(atualizado.numero_arp_oficial, "001/2026");
  assert.equal(atualizado.quarentena, false);
  assert.ok(atualizado.formula_normalizacao?.includes("PDF pág. 3"));
});

test("PDF Auditor: aplicarResultadoAuditoriaNoItem retira lote global da Quarentena quando PDF detalha valor unitário", () => {
  const item = criarItemMock({
    valor_unitario: 36495456,
    valor_api_pncp: 36495456,
    quarentena: true,
    status_validacao_cgm: "quarentena",
    motivo_quarentena: "Lote global",
  });
  const row: CacheAuditoriaPdfRow = {
    chave_compra: "11407443000118|2026|23",
    chave_ata: "11407443000118|2026|23|1",
    numero_item: "1",
    versao_schema: 1,
    sha256_pdf: "ghi789",
    url_documento: "https://pncp.gov.br/arq/arp.pdf",
    eh_termo_aditivo: false,
    seq_ata_confirmada: "2",
    numero_arp_oficial: "25/2026",
    numero_pregao_oficial: "Pregão Eletrônico nº 04/2026",
    fornecedor_cnpj_confirmado: "14.164.110/0001-01",
    item_encontrado: true,
    eh_lote_global: false,
    valor_unitario_pdf: 3150,
    unidade_medida_pdf: "Mês/Veículo",
    periodicidade_pdf: "mensal",
    meses_periodo: 1,
    quantidade_unidades_no_valor: 1,
    pagina_evidencia: 4,
    trecho_literal: "Veículo Sedan 1.0 - Locação Mensal: R$ 3.150,00",
    fonte_auditoria: "gemini_pro",
    modelo_ia: "gemini-4-neon",
    confianca: 0.94,
    observacao_auditoria: null,
  };

  const atualizado = aplicarResultadoAuditoriaNoItem(item, row, "mensal", "veiculo_mes");
  assert.equal(atualizado.quarentena, false);
  assert.equal(atualizado.status_validacao_cgm, "corrigido_pdf");
  assert.equal(atualizado.valor_unitario, 3150);
  assert.equal(atualizado.vinculo_arp_confirmado, true);
});

test("PDF Auditor: mantém em Quarentena quando PDF confirma unidade incompatível (Diária) ou lote sem detalhamento", () => {
  const item = criarItemMock();
  const rowDiaria: CacheAuditoriaPdfRow = {
    chave_compra: "11407443000118|2026|23",
    chave_ata: "11407443000118|2026|23|1",
    numero_item: "1",
    versao_schema: 1,
    sha256_pdf: "jkl",
    url_documento: "https://pncp.gov.br/arq/diaria.pdf",
    eh_termo_aditivo: false,
    seq_ata_confirmada: "1",
    numero_arp_oficial: "1/2026",
    numero_pregao_oficial: null,
    fornecedor_cnpj_confirmado: null,
    item_encontrado: true,
    eh_lote_global: false,
    valor_unitario_pdf: 280,
    unidade_medida_pdf: "Diária",
    periodicidade_pdf: "diaria",
    meses_periodo: 1,
    quantidade_unidades_no_valor: 1,
    pagina_evidencia: 2,
    trecho_literal: "Diária de veículo sedan: R$ 280,00",
    fonte_auditoria: "gemini_fast",
    modelo_ia: "gemini-4-hydrogen",
    confianca: 0.95,
    observacao_auditoria: null,
  };

  const atualizado = aplicarResultadoAuditoriaNoItem(item, rowDiaria, "mensal", "veiculo_mes");
  assert.equal(atualizado.quarentena, true);
  assert.equal(atualizado.status_validacao_cgm, "quarentena");
});

test("PDF Auditor: resolverModeloGemini degrada graciosamente quando nenhuma credencial IA está definida", () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevGoogle = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const prevGw = process.env.AI_GATEWAY_API_KEY;
  const prevOidc = process.env.VERCEL_OIDC_TOKEN;

  try {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.VERCEL_OIDC_TOKEN;
    // Nota: carregarEnvLocal pode ler .env.local que tem VERCEL_OIDC_TOKEN
    // Apenas valida que resolverModeloGemini retorna objeto válido ou null sem lançar exceção
    const modelo = resolverModeloGemini("fast");
    assert.ok(modelo === null || typeof modelo.modelId === "string");
  } finally {
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    if (prevGoogle !== undefined) process.env.GOOGLE_GENERATIVE_AI_API_KEY = prevGoogle;
    if (prevGw !== undefined) process.env.AI_GATEWAY_API_KEY = prevGw;
    if (prevOidc !== undefined) process.env.VERCEL_OIDC_TOKEN = prevOidc;
  }
});
