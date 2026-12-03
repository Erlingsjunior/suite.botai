import { and, asc, eq } from "drizzle-orm";
import { comNegocio } from "@/db/contexto";
import type { Executor } from "@/db/conexao";
import { itens } from "@/db/esquema";
import { registrarAuditoria } from "@/db/auditoria";
import { exigirPapel, PODE_CONFIGURAR_EQUIPE } from "@/auth";
import { naoEncontrado } from "@/shared/lib/erros";
import type { Contexto } from "@/shared/lib/contexto";

export type ItemDto = {
  id: string;
  tipo: "servico";
  nome: string;
  descricao: string;
  precoCentavos: number;
  duracaoMin: number;
  ativo: boolean;
};

type LinhaItem = typeof itens.$inferSelect;

function paraDto(l: LinhaItem): ItemDto {
  return {
    id: l.id,
    tipo: "servico",
    nome: l.nome,
    descricao: l.descricao,
    precoCentavos: l.precoCentavos,
    duracaoMin: l.duracaoMin ?? 0,
    ativo: l.ativo,
  };
}

/** Serviço do negócio (usado pela agenda para duração e preço). */
export async function buscarServico(tx: Executor, negocioId: string, id: string): Promise<ItemDto | null> {
  const [l] = await tx
    .select()
    .from(itens)
    .where(and(eq(itens.negocioId, negocioId), eq(itens.id, id), eq(itens.tipo, "servico")));
  return l ? paraDto(l) : null;
}

export async function listarItens(ctx: Contexto): Promise<ItemDto[]> {
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const linhas = await tx
      .select()
      .from(itens)
      .where(and(eq(itens.negocioId, ctx.negocioId), eq(itens.tipo, "servico")))
      .orderBy(asc(itens.nome));
    return linhas.map(paraDto);
  });
}

export async function criarItem(
  ctx: Contexto,
  dados: { nome: string; descricao?: string; precoCentavos: number; duracaoMin: number },
): Promise<ItemDto> {
  exigirPapel(ctx, PODE_CONFIGURAR_EQUIPE);
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const [l] = await tx
      .insert(itens)
      .values({
        negocioId: ctx.negocioId,
        tipo: "servico",
        nome: dados.nome.trim(),
        descricao: dados.descricao?.trim() ?? "",
        precoCentavos: dados.precoCentavos,
        duracaoMin: dados.duracaoMin,
      })
      .returning();
    const dto = paraDto(l!);
    await registrarAuditoria(tx, {
      negocioId: ctx.negocioId,
      usuarioId: ctx.usuarioId,
      acao: "criar",
      entidade: "item",
      entidadeId: dto.id,
      depois: dto,
    });
    return dto;
  });
}

export async function atualizarItem(
  ctx: Contexto,
  id: string,
  dados: Partial<{ nome: string; descricao: string; precoCentavos: number; duracaoMin: number; ativo: boolean }>,
): Promise<ItemDto> {
  exigirPapel(ctx, PODE_CONFIGURAR_EQUIPE);
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const antes = await buscarServico(tx, ctx.negocioId, id);
    if (!antes) throw naoEncontrado("Item");
    const [l] = await tx
      .update(itens)
      .set({
        ...(dados.nome !== undefined ? { nome: dados.nome.trim() } : {}),
        ...(dados.descricao !== undefined ? { descricao: dados.descricao.trim() } : {}),
        ...(dados.precoCentavos !== undefined ? { precoCentavos: dados.precoCentavos } : {}),
        ...(dados.duracaoMin !== undefined ? { duracaoMin: dados.duracaoMin } : {}),
        ...(dados.ativo !== undefined ? { ativo: dados.ativo } : {}),
      })
      .where(and(eq(itens.negocioId, ctx.negocioId), eq(itens.id, id)))
      .returning();
    const depois = paraDto(l!);
    await registrarAuditoria(tx, {
      negocioId: ctx.negocioId,
      usuarioId: ctx.usuarioId,
      acao: "atualizar",
      entidade: "item",
      entidadeId: id,
      antes,
      depois,
    });
    return depois;
  });
}
