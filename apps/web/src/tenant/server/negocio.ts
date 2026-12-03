import { eq } from "drizzle-orm";
import { comNegocio } from "@/db/contexto";
import type { Executor } from "@/db/conexao";
import { negocios } from "@/db/esquema";
import { registrarAuditoria } from "@/db/auditoria";
import { exigirPapel, PODE_CONFIGURAR_NEGOCIO } from "@/auth";
import { ErroDominio, naoEncontrado } from "@/shared/lib/erros";
import type { Contexto } from "@/shared/lib/contexto";
import { fusoValido } from "@/shared/utils/datas";
import { gerarPaleta } from "@suite/tema";
import type { Idioma } from "@suite/i18n";

export type Plano = "bot" | "bot_agenda" | "bot_suite" | "bot_suite_ia";

export type NegocioDto = {
  id: string;
  nome: string;
  slug: string;
  plano: Plano;
  fuso: string;
  idiomaPadrao: Idioma;
  tema: { primaria: string };
};

type LinhaNegocio = typeof negocios.$inferSelect;

export function paraNegocioDto(l: LinhaNegocio): NegocioDto {
  return {
    id: l.id,
    nome: l.nome,
    slug: l.slug,
    plano: l.plano,
    fuso: l.fuso,
    idiomaPadrao: l.idiomaPadrao,
    tema: { primaria: l.tema.primaria },
  };
}

export async function buscarNegocio(tx: Executor, negocioId: string): Promise<NegocioDto | null> {
  const [l] = await tx.select().from(negocios).where(eq(negocios.id, negocioId));
  return l ? paraNegocioDto(l) : null;
}

export async function obterNegocio(ctx: Contexto): Promise<NegocioDto> {
  const n = await comNegocio(ctx.db, ctx.negocioId, (tx) => buscarNegocio(tx, ctx.negocioId));
  if (!n) throw naoEncontrado("Negócio");
  return n;
}

export async function atualizarNegocio(
  ctx: Contexto,
  dados: Partial<{ nome: string; fuso: string; idiomaPadrao: Idioma; tema: { primaria: string } }>,
): Promise<NegocioDto> {
  exigirPapel(ctx, PODE_CONFIGURAR_NEGOCIO);
  if (dados.fuso !== undefined && !fusoValido(dados.fuso)) throw new ErroDominio("invalido", "Fuso horário desconhecido");
  if (dados.tema) {
    const paleta = gerarPaleta(dados.tema);
    if (!paleta.ok) throw new ErroDominio("invalido", "Essa cor não permite contraste legível (AA)");
  }
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const antes = await buscarNegocio(tx, ctx.negocioId);
    if (!antes) throw naoEncontrado("Negócio");
    const [l] = await tx
      .update(negocios)
      .set({
        ...(dados.nome !== undefined ? { nome: dados.nome.trim() } : {}),
        ...(dados.fuso !== undefined ? { fuso: dados.fuso } : {}),
        ...(dados.idiomaPadrao !== undefined ? { idiomaPadrao: dados.idiomaPadrao } : {}),
        ...(dados.tema !== undefined ? { tema: { primaria: dados.tema.primaria.toLowerCase() } } : {}),
      })
      .where(eq(negocios.id, ctx.negocioId))
      .returning();
    const depois = paraNegocioDto(l!);
    await registrarAuditoria(tx, {
      negocioId: ctx.negocioId,
      usuarioId: ctx.usuarioId,
      acao: "atualizar",
      entidade: "negocio",
      entidadeId: ctx.negocioId,
      antes,
      depois,
    });
    return depois;
  });
}
