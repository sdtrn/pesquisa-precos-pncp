import test from "node:test";
import assert from "node:assert/strict";
import {
  executarPipelinePesquisa,
  extrairIdentificacaoOficialArpLicitacao,
  selecionarItensQuarentena,
  selecionarMelhorResultadoHomologado,
  selecionarTodosItensOrdenados,
} from "../../src/lib/domain/pipeline.ts";
import { PNCPClient } from "../../src/lib/domain/pncp-client.ts";
import type { ParametrosPipeline } from "../../src/lib/domain/types.ts";

test("CGM Camada 1: extrairIdentificacaoOficialArpLicitacao usa numeroCompra oficial e evita sequencial interno", () => {
  const ident = extrairIdentificacaoOficialArpLicitacao(
    {
      title: "Ata nº 1/2026",
      ano: "2026",
      numero_sequencial_compra_ata: "23",
      modalidade_licitacao_nome: "Pregão - Eletrônico",
      numero_controle_pncp: "11407443000118-1-000023/2026-000001",
    },
    {
      numeroAtaRegistroPreco: "1",
      anoAta: 2026,
    },
    {
      numeroCompra: "PCE 1",
      anoCompra: 2026,
      modalidadeNome: "Pregão - Eletrônico",
    }
  );
  assert.equal(ident.numeroArpOficial, "1/2026");
  assert.equal(ident.numeroCompraOficial, "Pregão - Eletrônico nº PCE 1/2026");
  assert.equal(
    ident.textoFinal,
    "ARP nº 1/2026 — Pregão - Eletrônico nº PCE 1/2026"
  );
});

test("CGM Camada 1: selecionarMelhorResultadoHomologado ignora cancelados e prioriza 1º colocado sobre cadastro de reserva", () => {
  const { melhorRes, menorValRes } = selecionarMelhorResultadoHomologado(
    [
      {
        valorUnitarioHomologado: 1500,
        situacaoCompraItemResultadoNome: "Cancelado",
        ordemClassificacaoSrp: 1,
      },
      {
        valorUnitarioHomologado: 2100,
        situacaoCompraItemResultadoNome: "Informado",
        reservaRemanescente: { codigo: 2, nome: "Cadastro de Reserva" },
        ordemClassificacaoSrp: 2,
      },
      {
        valorUnitarioHomologado: 2950,
        situacaoCompraItemResultadoNome: "Informado",
        reservaRemanescente: { codigo: 1, nome: "Não se aplica" },
        ordemClassificacaoSrp: 1,
      },
    ],
    false
  );
  assert.ok(melhorRes);
  assert.equal(menorValRes, 2950);
});

test("CGM Camada 1: compra multi-ARP resolvida via modulo-arp vincula cada item à sua ARP exata", async (t) => {
  const origBuscar = PNCPClient.prototype.buscarTodasAtasPorTermos;
  const origItens = PNCPClient.prototype.obterTodosItensCompra;
  const origRes = PNCPClient.prototype.obterResultadosItem;
  const origDetAta = PNCPClient.prototype.obterDetalheAta;
  const origDetCompra = PNCPClient.prototype.obterDetalheCompra;
  const origTodasAtas = PNCPClient.prototype.obterTodasAtasCompra;
  const origModuloArp = PNCPClient.prototype.consultarItensModuloArp;
  const origEnr = PNCPClient.prototype.enriquecerItensComArquivosAta;

  t.after(() => {
    PNCPClient.prototype.buscarTodasAtasPorTermos = origBuscar;
    PNCPClient.prototype.obterTodosItensCompra = origItens;
    PNCPClient.prototype.obterResultadosItem = origRes;
    PNCPClient.prototype.obterDetalheAta = origDetAta;
    PNCPClient.prototype.obterDetalheCompra = origDetCompra;
    PNCPClient.prototype.obterTodasAtasCompra = origTodasAtas;
    PNCPClient.prototype.consultarItensModuloArp = origModuloArp;
    PNCPClient.prototype.enriquecerItensComArquivosAta = origEnr;
  });

  PNCPClient.prototype.enriquecerItensComArquivosAta = async () => {};
  PNCPClient.prototype.buscarTodasAtasPorTermos = async () => ({
    atas: [
      {
        orgao_cnpj: "11407443000118",
        ano: "2026",
        numero_sequencial_compra_ata: "23",
        numero_sequencial: "1",
        numero_controle_pncp: "11407443000118-1-000023/2026-000001",
        orgao_nome: "FUNDO MUNICIPAL DE SAUDE DE ITUPORANGA",
        esfera_id: "F",
        uf: "SC",
        situacao_nome: "Vigente",
        cancelado: false,
        data_assinatura: "2026-04-30T10:00:00Z",
        data_inicio_vigencia: "2026-04-30T10:00:00Z",
        data_fim_vigencia: "2027-04-30T10:00:00Z",
        description: "Locação mensal de veículos tipo sedan",
        title: "Ata nº 1/2026",
      },
      {
        orgao_cnpj: "11407443000118",
        ano: "2026",
        numero_sequencial_compra_ata: "23",
        numero_sequencial: "2",
        numero_controle_pncp: "11407443000118-1-000023/2026-000002",
        orgao_nome: "FUNDO MUNICIPAL DE SAUDE DE ITUPORANGA",
        esfera_id: "F",
        uf: "SC",
        situacao_nome: "Vigente",
        cancelado: false,
        data_assinatura: "2026-04-30T10:00:00Z",
        data_inicio_vigencia: "2026-04-30T10:00:00Z",
        data_fim_vigencia: "2027-04-30T10:00:00Z",
        description: "Locação mensal de veículos tipo sedan",
        title: "Ata nº 2/2026",
      },
    ],
    conferenciasStatus: [],
  });
  PNCPClient.prototype.obterDetalheAta = async (_c, _a, _sc, sa) => ({
    numeroAtaRegistroPreco: sa,
    anoAta: 2026,
    dataAssinatura: "2026-04-30",
    cancelado: false,
  });
  PNCPClient.prototype.obterDetalheCompra = async () => ({
    numeroCompra: "PCE 1",
    anoCompra: 2026,
    modalidadeNome: "Pregão - Eletrônico",
    unidadeOrgao: { codigoUnidade: "999999" },
  });
  PNCPClient.prototype.obterTodasAtasCompra = async () => [
    {
      sequencialAta: 1,
      numeroAtaRegistroPreco: "1",
      anoAta: 2026,
      numeroControlePNCP: "11407443000118-1-000023/2026-000001",
    },
    {
      sequencialAta: 2,
      numeroAtaRegistroPreco: "2",
      anoAta: 2026,
      numeroControlePNCP: "11407443000118-1-000023/2026-000002",
    },
  ];
  PNCPClient.prototype.obterTodosItensCompra = async () => [
    {
      numeroItem: 1,
      descricao: "Locação mensal de veículo tipo sedan básico",
      unidadeMedida: "MÊS X VEÍCULO (MÊS X VE)",
      quantidade: 12,
      temResultado: true,
      situacaoCompraItemNome: "Homologado",
    },
    {
      numeroItem: 2,
      descricao: "Locação mensal de veículo tipo sedan executivo",
      unidadeMedida: "MÊS X VEÍCULO (MÊS X VE)",
      quantidade: 24,
      temResultado: true,
      situacaoCompraItemNome: "Homologado",
    },
  ];
  PNCPClient.prototype.obterResultadosItem = async (_c, _a, _sc, numI) => [
    {
      numeroItem: Number(numI),
      valorUnitarioHomologado: numI === "1" ? 2950 : 4100,
      quantidadeHomologada: numI === "1" ? 12 : 24,
      nomeRazaoSocialFornecedor: numI === "1" ? "LOCADORA A" : "LOCADORA B",
      niFornecedor: numI === "1" ? "14164110000101" : "22222222000122",
    },
  ];
  PNCPClient.prototype.consultarItensModuloArp = async () => [
    {
      numeroControlePncpAta: "11407443000118-1-000023/2026-000001",
      numeroAtaRegistroPreco: "1/2026",
      numeroItem: "1",
      niFornecedor: "14164110000101",
      nomeRazaoSocialFornecedor: "LOCADORA A",
      valorUnitario: 2950,
      valorTotal: 35400,
      quantidadeHomologadaVencedor: 12,
      classificacaoFornecedor: "001",
    },
    {
      numeroControlePncpAta: "11407443000118-1-000023/2026-000002",
      numeroAtaRegistroPreco: "2/2026",
      numeroItem: "2",
      niFornecedor: "22222222000122",
      nomeRazaoSocialFornecedor: "LOCADORA B",
      valorUnitario: 4100,
      valorTotal: 98400,
      quantidadeHomologadaVencedor: 24,
      classificacaoFornecedor: "001",
    },
  ];

  const params: ParametrosPipeline = {
    descricaoObjeto: "Locação mensal de veículo tipo sedan",
    termosBusca: ["locacao veiculo sedan"],
    requisitos: [],
    escopoOrgaos: "Todos os órgãos do Brasil",
    apenasMunicipiosBilionarios: false,
    statusAta: "Vigentes",
    tipoDataPeriodo: "Vigência",
    usarCache: false,
  };

  const res = await executarPipelinePesquisa(params);
  assert.equal(res.itens_candidatos.length, 2);

  const item1 = res.itens_candidatos.find((i) => i.numero_item_lote === "1")!;
  const item2 = res.itens_candidatos.find((i) => i.numero_item_lote === "2")!;
  assert.equal(item1.seq_ata, "1");
  assert.equal(item1.vinculo_arp_confirmado, true);
  assert.equal(item1.numero_compra_oficial, "Pregão - Eletrônico nº PCE 1/2026");
  assert.equal(item1.valor_unitario, 2950);

  assert.equal(item2.seq_ata, "2");
  assert.equal(item2.vinculo_arp_confirmado, true);
  assert.equal(item2.valor_unitario, 4100);
});

test("CGM Camada 1: compra multi-ARP sem modulo-arp e lote global vão para Quarentena fora do ranking principal", async (t) => {
  const origBuscar = PNCPClient.prototype.buscarTodasAtasPorTermos;
  const origItens = PNCPClient.prototype.obterTodosItensCompra;
  const origRes = PNCPClient.prototype.obterResultadosItem;
  const origDetAta = PNCPClient.prototype.obterDetalheAta;
  const origDetCompra = PNCPClient.prototype.obterDetalheCompra;
  const origTodasAtas = PNCPClient.prototype.obterTodasAtasCompra;
  const origModuloArp = PNCPClient.prototype.consultarItensModuloArp;
  const origEnr = PNCPClient.prototype.enriquecerItensComArquivosAta;

  t.after(() => {
    PNCPClient.prototype.buscarTodasAtasPorTermos = origBuscar;
    PNCPClient.prototype.obterTodosItensCompra = origItens;
    PNCPClient.prototype.obterResultadosItem = origRes;
    PNCPClient.prototype.obterDetalheAta = origDetAta;
    PNCPClient.prototype.obterDetalheCompra = origDetCompra;
    PNCPClient.prototype.obterTodasAtasCompra = origTodasAtas;
    PNCPClient.prototype.consultarItensModuloArp = origModuloArp;
    PNCPClient.prototype.enriquecerItensComArquivosAta = origEnr;
  });

  PNCPClient.prototype.enriquecerItensComArquivosAta = async () => {};
  PNCPClient.prototype.buscarTodasAtasPorTermos = async () => ({
    atas: [
      {
        orgao_cnpj: "21466597000134",
        ano: "2026",
        numero_sequencial_compra_ata: "14",
        numero_sequencial: "1",
        numero_controle_pncp: "21466597000134-1-000014/2026-000001",
        orgao_nome: "CIDERSU",
        esfera_id: "F",
        uf: "MG",
        situacao_nome: "Vigente",
        cancelado: false,
        data_assinatura: "2026-06-01T10:00:00Z",
        data_inicio_vigencia: "2026-06-01T10:00:00Z",
        data_fim_vigencia: "2027-06-01T10:00:00Z",
        description: "Locação de veículos sedan",
        title: "Ata nº 10/2026",
      },
    ],
    conferenciasStatus: [],
  });
  PNCPClient.prototype.obterDetalheAta = async () => ({
    numeroAtaRegistroPreco: "10",
    anoAta: 2026,
  });
  PNCPClient.prototype.obterDetalheCompra = async () => ({
    numeroCompra: "4",
    anoCompra: 2026,
    modalidadeNome: "Pregão - Eletrônico",
  });
  PNCPClient.prototype.obterTodasAtasCompra = async () => [
    { sequencialAta: 1, numeroAtaRegistroPreco: "10", anoAta: 2026 },
    { sequencialAta: 2, numeroAtaRegistroPreco: "11", anoAta: 2026 },
  ];
  PNCPClient.prototype.consultarItensModuloArp = async () => [];
  PNCPClient.prototype.obterTodosItensCompra = async () => [
    {
      numeroItem: 1,
      descricao: "LOTE 1 - VEÍCULOS LEVES E SEDAN",
      unidadeMedida: "Unidade",
      quantidade: 1,
      temResultado: true,
      situacaoCompraItemNome: "Homologado",
    },
  ];
  PNCPClient.prototype.obterResultadosItem = async () => [
    {
      numeroItem: 1,
      valorUnitarioHomologado: 36495456,
      quantidadeHomologada: 1,
      nomeRazaoSocialFornecedor: "ZERMATT",
      niFornecedor: "13778849000132",
    },
  ];

  const res = await executarPipelinePesquisa({
    descricaoObjeto: "Locação mensal de veículo tipo sedan",
    termosBusca: ["locacao veiculo sedan"],
    requisitos: [],
    escopoOrgaos: "Todos os órgãos do Brasil",
    apenasMunicipiosBilionarios: false,
    statusAta: "Vigentes",
    tipoDataPeriodo: "Vigência",
    usarCache: false,
  });

  assert.equal(res.itens_candidatos.length, 1);
  const it = res.itens_candidatos[0];
  assert.equal(it.quarentena, true);
  assert.equal(it.status_validacao_cgm, "quarentena");
  assert.ok(it.risco_auditoria?.includes("multi_arp"));
  assert.ok(it.risco_auditoria?.includes("lote_global"));
  assert.equal(it.atas_candidatas_compra?.length, 2);

  // Ranking principal exclui quarentena
  assert.equal(selecionarTodosItensOrdenados(res.itens_candidatos, true).length, 0);
  // Quarentena retorna o item
  assert.equal(selecionarItensQuarentena(res.itens_candidatos, true).length, 1);
});
