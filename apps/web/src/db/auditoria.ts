import type { Executor } from "./conexao";
import { auditoria } from "./esquema";

/** Quem mudou o quê e quando (agenda, preços, equipe…). */
export async function registrarAuditoria(
  tx: Executor,
  r: {
    negocioId: string;
    usuarioId: string | null;
    acao: string;
    entidade: string;
    entidadeId?: string | null;
    antes?: unknown;
    depois?: unknown;
  },
) {
  await tx.insert(auditoria).values({
    negocioId: r.negocioId,
    usuarioId: r.usuarioId,
    acao: r.acao,
    entidade: r.entidade,
    entidadeId: r.entidadeId ?? null,
    antes: r.antes ?? null,
    depois: r.depois ?? null,
  });
}
