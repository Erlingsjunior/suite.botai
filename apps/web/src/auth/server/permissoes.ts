import { ErroDominio } from "@/shared/lib/erros";
import type { Contexto, Papel } from "@/shared/lib/contexto";

/** Quem pode configurar equipe, itens e expediente (seção 10 do desenho). */
export const PODE_CONFIGURAR_EQUIPE: readonly Papel[] = ["dono", "gerente"];
/** Nome, tema, fuso e idioma do negócio: só o dono. */
export const PODE_CONFIGURAR_NEGOCIO: readonly Papel[] = ["dono"];

export function exigirPapel(ctx: Pick<Contexto, "papel">, papeis: readonly Papel[]) {
  if (!papeis.includes(ctx.papel)) throw new ErroDominio("proibido", "Seu papel não permite esta ação");
}
