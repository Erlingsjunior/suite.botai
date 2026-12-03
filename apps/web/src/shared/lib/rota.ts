import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod/v4";
import { obterBanco } from "@/db/conexao";
import { COOKIE_SESSAO, contextoDaSessao, lerSessao, type Sessao } from "@/auth/servidor";
import { ErroDominio } from "./erros";
import type { Contexto } from "./contexto";

/**
 * Rotas finas: validar com o Zod gerado do contrato, chamar o domínio, responder.
 * Aqui ficam só a sessão e a tradução de erros para o schema `Erro`.
 */

export type Params<T> = { params: Promise<T> };

export function respostaDeErro(erro: unknown): NextResponse {
  if (erro instanceof ErroDominio) return NextResponse.json(erro.paraResposta(), { status: erro.status });
  if (erro instanceof z.ZodError)
    return NextResponse.json(
      { codigo: "invalido", mensagem: "Dados inválidos", detalhes: z.flattenError(erro) },
      { status: 400 },
    );
  if (erro instanceof SyntaxError)
    return NextResponse.json({ codigo: "invalido", mensagem: "JSON inválido" }, { status: 400 });
  console.error("[api] erro inesperado", erro);
  return NextResponse.json({ codigo: "interno", mensagem: "Erro interno" }, { status: 500 });
}

export async function lerCorpo<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const texto = await req.text();
  return schema.parse(texto ? JSON.parse(texto) : {});
}

export function lerBusca<T extends z.ZodType>(req: NextRequest, schema: T): z.infer<T> {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams));
}

/** Rota que exige sessão: entrega o contexto (negócio, usuário, papel) ao handler. */
export function comSessao<P = unknown>(
  handler: (req: NextRequest, ctx: Contexto, extras: { params: P; sessao: Sessao }) => Promise<Response>,
) {
  return async (req: NextRequest, rota: Params<P>) => {
    try {
      const { db } = await obterBanco();
      const sessao = await lerSessao(db, req.cookies.get(COOKIE_SESSAO)?.value);
      const params = (await rota?.params) as P;
      return await handler(req, contextoDaSessao(db, sessao), { params, sessao });
    } catch (erro) {
      return respostaDeErro(erro);
    }
  };
}

export const json = (dados: unknown, status = 200) => NextResponse.json(dados, { status });
export const semConteudo = () => new NextResponse(null, { status: 204 });
