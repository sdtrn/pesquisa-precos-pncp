# Especificação Técnica: Fidedignidade CGM e Auditoria Híbrida em 2 Camadas (API PNCP + PDF Oficial da ARP)

**Data:** 07/12/2026  
**Status:** Aprovado para Execução  
**Contexto:** Controladoria-Geral do Município (CGM) — Pesquisa de Preços sob a Lei nº 14.133/2021

---

## 1. Causas Raiz Diagnosticadas
1. **Numeração errada de ARP e Pregão:** `detAta` só era consultado quando faltavam datas e `detCompra` era sempre `null`, fazendo o sistema exibir sequenciais internos do PNCP (ex.: `Pregão nº 23/2026` no lugar de `Pregão nº PCE 1/2026`).
2. **Múltiplas ARPs na mesma licitação:** A API de itens do PNCP lista itens por compra, não por ata (`seqAta`). O pipeline carimbava todos os itens da compra com a primeira ARP do loop e descartava os demais pela Regra R6.
3. **Falsa divisão no normalizador:** Unidades reais como `"MÊS X VEÍCULO (MÊS X VE)"` não eram reconhecidas e quantidades como `60` (5 veículos × 12 meses) não eram identificadas como produto `N × meses`, gerando divisão indevida por `N`.
4. **Valores globais/anuais/lotes exibidos como unitários:** Quando `quantitativo === null`, o retorno precoce pulava a divisão por meses; além disso, lotes globais (ex.: `quantidade = 1`, `unidade = "Unidade"`, `R$ 36,4M`) e periodicidades plurianuais/diárias contaminavam o ranking e a média.
5. **Seleção simplista de resultado homologado:** O cache do endpoint `2.1` do Dados Abertos injetava resultado único sem checar `ordemClassificacaoSrp`, reserva remanescente ou cancelamentos.
6. **Ausência de trilha de prova documental:** Falta de selo de validação contra o PDF oficial da ARP, comparativo `API × PDF` e quarentena para itens não comprovados.

---

## 2. Arquitetura Híbrida em 2 Camadas e Estratégia Anti-Latência

### Camada 1 — APIs Oficiais Corrigidas (Entrega Imediata)
- Pré-carregamento paralelo (`MAX_PARALLEL_WORKERS = 20`) de `obterDetalheAta`, `obterDetalheCompra` e `obterTodasAtasCompra` para todas as compras com candidatos A/B.
- Uso obrigatório de `numeroCompra` oficial e `numeroAtaRegistroPreco` oficial em `montarIdentificacaoArpLicitacao`.
- Remoção da injeção prematura de resultados únicos no endpoint `2.1` do Dados Abertos; seleção rigorosa em `selecionarMelhorResultadoHomologado` priorizando resultados ativos, não-reserva (`reservaRemanescente?.codigo === 1`) e menor `ordemClassificacaoSrp`.
- Em compras com **2+ ARPs**: consulta rápida (timeout `2.8s`, `0 retries`) ao `modulo-arp/2_consultarARPItem` do Compras.gov.br; se não coberto, encaminhamento automático à Camada 2 mantendo o item em **Quarentena** até comprovação de vínculo `Item ↔ ARP`.
- Hidratação instantânea em lote via `pncp_auditoria_pdf_cache` no PostgreSQL antes do envio do resultado SSE.

### Camada 2 — Auditoria no PDF Oficial da ARP (Streaming Progressivo Não-Bloqueante)
- Executada automaticamente em background após a entrega imediata da Camada 1 para os **Top 20** candidatos + até **10 itens de risco** (`multi_arp`, `lote_global`, `unidade_ambigua`), além de execução **sob demanda** via `/api/auditar-arp`.
- **Motor Híbrido:**
  1. Triagem local leve com `unpdf` (resolução rápida de vínculo multi-ARP e validação exata `unpdf_exato` quando CNPJ + valor unitário exato + nº da ARP constam no texto nativo sem aditivos/lotes).
  2. Auditoria multimodal com **Gemini via Vercel AI SDK v6** (`generateText` + `Output.object({ schema })`), suportando `GEMINI_API_KEY` direta (`@ai-sdk/google`) e fallback Vercel AI Gateway (`AI_GATEWAY_API_KEY` / OIDC), usando `gemini-4-hydrogen` por padrão e escalonando para `gemini-4-neon` em PDFs escaneados ou baixa confiança (`< 0.85`).
  3. Inspeção prioritária de **Termos Aditivos / Apostilamentos** mais recentes para capturar reajustes/repactuações vigentes.
- **Precedência:** O documento oficial da ARP (ou Termo Aditivo vigente) prevalece sobre a API do PNCP quando comprovar item, unidade e valor com página e trecho citados (`Corrigido pelo PDF` com comparativo `API × PDF`).

---

## 3. Política de Normalização, Base de Comparação e Quarentena CGM
- **Base de Comparação configurável:** `mensal` (`R$/mês`), `anual` (`R$/ano`) ou `bruto` (`R$`).
- **Rigor CGM:** Proibição de heurísticas frágeis; reconhecimento de unidades compostas do PNCP (`MÊS X VEÍCULO`, etc.) e multiplicações `N × meses`; tratamento de periodicidades plurianuais (`12/24/30/36/48/60 meses`).
- **Quarentena Automática:** Lotes globais sem detalhamento no PDF, unidades incompatíveis (`diária`, `km`, `hora`) e itens multi-ARP sem vínculo comprovado ficam fora do ranking principal e da média/mediana, podendo ser auditados no PDF ou promovidos manualmente pelo auditor com justificativa e citação de página.

---

## 4. Persistência PostgreSQL (`pncp_auditoria_pdf_cache`)
- Tabela idempotente criada em `inicializarBancoPncp()` com chave única `(chave_compra, numero_item, versao_schema)`, armazenando `sha256_pdf`, `url_documento`, `eh_termo_aditivo`, `seq_ata_confirmada`, `numero_arp_oficial`, `numero_pregao_oficial`, `fornecedor_cnpj_confirmado`, `valor_unitario_pdf`, `unidade_medida_pdf`, `periodicidade_pdf`, `meses_periodo`, `quantidade_unidades_no_valor`, `pagina_evidencia`, `trecho_literal`, `fonte_auditoria`, `modelo_ia`, `confianca` e `auditado_em`.

---

## 5. Trilha de Auditoria CGM e Trava Inteligente na Exportação
- Selos padronizados (`verificado_pdf`, `corrigido_pdf`, `confirmado_api`, `validado_manual`, `pendente_pdf`, `quarentena`) exibidos no `Top20SelectionModal`, `ConsolidatedReportPanel` e exportadores (`.xlsx`, `.pdf`, `.csv`).
- Antes de exportar Excel ou PDF A4, se houver itens selecionados sem auditoria em PDF ou validação manual, o sistema exibe modal oferecendo **Auditar Pendentes no PDF Agora** ou **Confirmar Conferência Manual e Exportar** (registrando a declaração do auditor no relatório).
