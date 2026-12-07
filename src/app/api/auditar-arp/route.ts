import {
  AUDIT_PDF_CONCURRENCY,
  AUDIT_SCHEMA_VERSION,
  BASE_COMPARACAO_MENSAL,
} from "@/data/constants";
import { PNCPClient } from "@/lib/domain/pncp-client";
import { chaveItemUnica } from "@/lib/domain/statistics";
import type {
  BaseComparacaoPreco,
  ItemCandidato,
  ModoNormalizacaoPreco,
} from "@/lib/domain/types";
import {
  buscarCacheAuditoriaPdfLote,
  type CacheAuditoriaPdfRow,
} from "@/lib/server/db";
import {
  aplicarResultadoAuditoriaNoItem,
  auditarItemNoPdfOficial,
  persistirAuditoriaPdfNoCache,
  temCredencialIaAuditoria,
} from "@/lib/server/pdf-auditor";
import {
  extrairTokenDosCookies,
  verificarTokenSessao,
} from "@/lib/server/session-edge";

export const maxDuration = 300;

interface AuditarArpPayload {
  itens: ItemCandidato[];
  baseComparacao?: BaseComparacaoPreco;
  modoNormalizacao?: ModoNormalizacaoPreco;
  forcarReauditoria?: boolean;
}

export async function POST(req: Request): Promise<Response> {
  const cookieHeader = req.headers.get("cookie");
  const token = extrairTokenDosCookies(cookieHeader);
  const sessao = token ? await verificarTokenSessao(token) : null;
  if (!sessao) {
    return Response.json(
      { error: "Sessão expirada ou não autenticada." },
      { status: 401 }
    );
  }

  let body: AuditarArpPayload;
  try {
    body = (await req.json()) as AuditarArpPayload;
  } catch {
    return Response.json({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const itensEntrada = Array.isArray(body?.itens) ? body.itens.slice(0, 40) : [];
  if (itensEntrada.length === 0) {
    return Response.json(
      { error: "Nenhum item enviado para auditoria." },
      { status: 400 }
    );
  }

  const baseComparacao: BaseComparacaoPreco =
    body.baseComparacao ?? BASE_COMPARACAO_MENSAL;
  const modoNormalizacao: ModoNormalizacaoPreco =
    body.modoNormalizacao ?? "auto";
  const forcarReauditoria = Boolean(body.forcarReauditoria);
  const iaDisponivel = temCredencialIaAuditoria();

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // Stream fechada pelo cliente
        }
      };

      try {
        let cacheMap = new Map<string, CacheAuditoriaPdfRow>();
        if (!forcarReauditoria) {
          try {
            const chavesCompra = itensEntrada.map(
              (it) => `${it.cnpj_orgao}|${it.ano_compra}|${it.seq_compra}`
            );
            cacheMap = await buscarCacheAuditoriaPdfLote(
              chavesCompra,
              AUDIT_SCHEMA_VERSION
            );
          } catch {
            // Segue sem cache se DB estiver indisponível
          }
        }

        const total = itensEntrada.length;
        let done = 0;
        let verificados = 0;
        let corrigidos = 0;
        let quarentena = 0;

        const pendentes: ItemCandidato[] = [];
        for (const it of itensEntrada) {
          if (req.signal.aborted) break;
          const chaveCache = `${it.cnpj_orgao}|${it.ano_compra}|${it.seq_compra}|${it.numero_item_lote}`;
          const cached = cacheMap.get(chaveCache);
          if (cached && !forcarReauditoria) {
            const chaveAntiga = chaveItemUnica(it);
            const itemAtualizado = aplicarResultadoAuditoriaNoItem(
              it,
              cached,
              baseComparacao,
              modoNormalizacao
            );
            if (itemAtualizado.status_validacao_cgm === "verificado_pdf") verificados++;
            else if (itemAtualizado.status_validacao_cgm === "corrigido_pdf") corrigidos++;
            else if (itemAtualizado.quarentena) quarentena++;

            done++;
            sendEvent({
              type: "item_audited",
              chaveAntiga,
              itemAtualizado,
            });
            sendEvent({
              type: "audit_progress",
              done,
              total,
              currentArp: itemAtualizado.numero_arp_licitacao,
            });
          } else {
            pendentes.push(it);
          }
        }

        if (pendentes.length > 0 && !req.signal.aborted) {
          const client = new PNCPClient(true);
          let idx = 0;

          const worker = async () => {
            while (idx < pendentes.length && !req.signal.aborted) {
              const current = pendentes[idx++];
              if (!current) continue;
              const chaveAntiga = chaveItemUnica(current);
              try {
                const { itemAtualizado, cacheRow } =
                  await auditarItemNoPdfOficial(current, {
                    baseComparacao,
                    modoNormalizacao,
                    abortSignal: req.signal,
                    client,
                  });

                if (cacheRow) {
                  await persistirAuditoriaPdfNoCache(cacheRow);
                }

                if (itemAtualizado.status_validacao_cgm === "verificado_pdf")
                  verificados++;
                else if (itemAtualizado.status_validacao_cgm === "corrigido_pdf")
                  corrigidos++;
                else if (itemAtualizado.quarentena) quarentena++;

                done++;
                sendEvent({
                  type: "item_audited",
                  chaveAntiga,
                  itemAtualizado,
                });
                sendEvent({
                  type: "audit_progress",
                  done,
                  total,
                  currentArp: itemAtualizado.numero_arp_licitacao,
                });
              } catch {
                done++;
                sendEvent({
                  type: "audit_progress",
                  done,
                  total,
                  currentArp: current.numero_arp_licitacao,
                });
              }
            }
          };

          const workers = Math.min(AUDIT_PDF_CONCURRENCY, pendentes.length);
          await Promise.all(Array.from({ length: workers }, () => worker()));
        }

        sendEvent({
          type: "audit_complete",
          totalAuditados: done,
          verificados,
          corrigidos,
          quarentena,
          iaDisponivel,
        });
      } catch (err) {
        sendEvent({
          type: "audit_error",
          error: err instanceof Error ? err.message : String(err),
        });
      } finally {
        try {
          controller.close();
        } catch {
          // Ignore
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
