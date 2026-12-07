import test from "node:test";
import assert from "node:assert/strict";
import {
  calcularPrecoNormalizado,
  detectarMesesPeriodo,
} from "../../src/lib/domain/normalizador-precos.ts";

test("CGM Normalizador: reconhece unidade composta real PNCP 'MÊS X VEÍCULO (MÊS X VE)' sem dividir por N", () => {
  const res = calcularPrecoNormalizado({
    valorHomologado: 2950,
    quantidadeItem: 156,
    quantidadeHomologada: 156,
    unidadeMedidaItem: "MÊS X VEÍCULO (MÊS X VE)",
    descricaoItem: "Locação mensal de 13 veículos tipo sedan",
    modoNormalizacao: "veiculo_mes",
    baseComparacao: "mensal",
  });
  assert.equal(res.valorNormalizado, 2950);
  assert.equal(res.normalizado, false);
  assert.equal(res.requerQuarentena, false);
  assert.equal(res.periodicidadeDetectada, "mensal");
});

test("CGM Normalizador: bloqueia falsa divisão quando quantidadeItem = N × 12 meses (ex.: 60 = 5 veículos × 12 meses)", () => {
  const res = calcularPrecoNormalizado({
    valorHomologado: 3500,
    quantidadeItem: 60,
    quantidadeHomologada: 60,
    unidadeMedidaItem: "Mês",
    descricaoItem: "Locação mensal de 5 veículos tipo sedan pelo período de 12 meses",
    modoNormalizacao: "veiculo_mes",
    baseComparacao: "mensal",
  });
  assert.equal(res.valorNormalizado, 3500);
  assert.equal(res.normalizado, false);
  assert.equal(res.requerQuarentena, false);
});

test("CGM Normalizador: divide por 12 mesmo quando quantitativo de veículos for ausente (quantitativo === null) se unidade for Ano", () => {
  const res = calcularPrecoNormalizado({
    valorHomologado: 48000,
    quantidadeItem: 1,
    unidadeMedidaItem: "Ano",
    descricaoItem: "Locação de veículo tipo sedan sem motorista",
    modoNormalizacao: "veiculo_mes",
    baseComparacao: "mensal",
  });
  assert.equal(res.valorNormalizado, 4000);
  assert.equal(res.normalizado, true);
  assert.equal(res.mesesDetectados, 12);
  assert.equal(res.formula, "R$ 48.000,00 ÷ 12 m = R$ 4.000,00/mês/veículo");
});

test("CGM Normalizador: detecta periodicidades plurianuais (24/36 meses) em unidade global", () => {
  assert.equal(
    detectarMesesPeriodo("Locação de veículo sedan - vigência de 24 meses - valor global", "Unidade", 1),
    24
  );
  const res = calcularPrecoNormalizado({
    valorHomologado: 72000,
    quantidadeItem: 1,
    unidadeMedidaItem: "Unidade",
    descricaoItem: "Locação de veículo sedan - contrato global 24 meses",
    modoNormalizacao: "veiculo_mes",
    baseComparacao: "mensal",
  });
  assert.equal(res.valorNormalizado, 3000);
  assert.equal(res.mesesDetectados, 24);
  assert.equal(res.periodicidadeDetectada, "plurianual");
});

test("CGM Normalizador: isola unidades incompatíveis (Diária, KM, Hora) em Quarentena", () => {
  for (const un of ["Diária", "KM", "Hora"]) {
    const res = calcularPrecoNormalizado({
      valorHomologado: 250,
      quantidadeItem: 100,
      unidadeMedidaItem: un,
      descricaoItem: "Locação de veículo tipo sedan",
      modoNormalizacao: "veiculo_mes",
      baseComparacao: "mensal",
    });
    assert.equal(res.unidadeIncompativel, true);
    assert.equal(res.requerQuarentena, true);
    assert.equal(res.valorNormalizado, 250);
  }
});

test("CGM Normalizador: isola Lote Global (ex.: CIDERSU LOTE 1 R$ 36.495.456,00) em Quarentena", () => {
  const res = calcularPrecoNormalizado({
    valorHomologado: 36495456,
    quantidadeItem: 1,
    unidadeMedidaItem: "Unidade",
    descricaoItem: "LOTE 1 - VEÍCULOS LEVES E MOTOCICLETAS",
    modoNormalizacao: "veiculo_mes",
    baseComparacao: "mensal",
  });
  assert.equal(res.ehLoteGlobal, true);
  assert.equal(res.requerQuarentena, true);
  assert.equal(res.periodicidadeDetectada, "global");
});

test("CGM Normalizador: suporta base de comparação Anual e Bruto", () => {
  const anual = calcularPrecoNormalizado({
    valorHomologado: 3000,
    quantidadeItem: 12,
    unidadeMedidaItem: "Mês",
    descricaoItem: "Locação mensal de veículo tipo sedan",
    modoNormalizacao: "veiculo_mes",
    baseComparacao: "anual",
  });
  assert.equal(anual.valorNormalizado, 36000);
  assert.equal(anual.unidadeReferencia, "R$/ano/veículo");
  assert.equal(anual.normalizado, true);

  const bruto = calcularPrecoNormalizado({
    valorHomologado: 36000,
    quantidadeItem: 1,
    unidadeMedidaItem: "Ano",
    descricaoItem: "Locação de 3 veículos tipo sedan",
    modoNormalizacao: "veiculo_mes",
    baseComparacao: "bruto",
  });
  assert.equal(bruto.valorNormalizado, 36000);
  assert.equal(bruto.unidadeReferencia, "R$");
  assert.equal(bruto.normalizado, false);
});
