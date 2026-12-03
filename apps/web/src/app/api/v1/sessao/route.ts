import { NextResponse, type NextRequest } from "next/server";
import { entrarMutationRequestSchema } from "@suite/cliente/zod";
import { obterBanco } from "@/db/conexao";
import { COOKIE_SESSAO, DURACAO_SESSAO_MS, entrar, lerSessao } from "@/auth/servidor";
import { lerCorpo, respostaDeErro } from "@/shared/lib/rota";

export async function GET(req: NextRequest) {
  try {
    const { db } = await obterBanco();
    return NextResponse.json(await lerSessao(db, req.cookies.get(COOKIE_SESSAO)?.value));
  } catch (erro) {
    return respostaDeErro(erro);
  }
}

export async function POST(req: NextRequest) {
  try {
    const dados = await lerCorpo(req, entrarMutationRequestSchema);
    const { db } = await obterBanco();
    const { sessao, cookie } = await entrar(db, dados);
    const resposta = NextResponse.json(sessao);
    resposta.cookies.set(COOKIE_SESSAO, cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: DURACAO_SESSAO_MS / 1000,
    });
    return resposta;
  } catch (erro) {
    return respostaDeErro(erro);
  }
}

export async function DELETE() {
  const resposta = new NextResponse(null, { status: 204 });
  resposta.cookies.delete(COOKIE_SESSAO);
  return resposta;
}
