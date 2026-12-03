import "server-only";
import { cookies } from "next/headers";
import { obterBanco } from "@/db/conexao";
import { COOKIE_SESSAO, lerSessao, type Sessao } from "./sessao";

/** Sessão para layouts e páginas do servidor. Null se não houver (ou estiver inválida). */
export async function sessaoDaPagina(): Promise<Sessao | null> {
  const cookie = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!cookie) return null;
  try {
    const { db } = await obterBanco();
    return await lerSessao(db, cookie);
  } catch {
    return null;
  }
}
