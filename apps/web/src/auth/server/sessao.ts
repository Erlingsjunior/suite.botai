import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import type { Banco } from "@/db/conexao";
import { comoSistema } from "@/db/contexto";
import { membros, negocios, usuarios } from "@/db/esquema";
import { USUARIO_TESTE } from "@/db/semente";
import { ErroDominio } from "@/shared/lib/erros";
import type { Contexto, Papel } from "@/shared/lib/contexto";
import { paraNegocioDto, type NegocioDto } from "@/tenant";
import type { Idioma } from "@suite/i18n";
import { firebaseConfigurado, obterVerificadorFirebase, type UsuarioFirebase } from "./firebase";

export const COOKIE_SESSAO = "suite_sessao";
export const DURACAO_SESSAO_MS = 5 * 24 * 60 * 60 * 1000; // 5 dias (máximo do Firebase: 14)

export type ModoAutenticacao = "desenvolvimento" | "firebase";

export type Sessao = {
  usuario: { id: string; nome: string; email: string; idioma: Idioma };
  negocio: NegocioDto;
  papel: Papel;
  modo: ModoAutenticacao;
};

/**
 * Modo de login: `AUTH_MODO` no .env manda; sem ele, Firebase se estiver configurado,
 * senão desenvolvimento (usuário de teste local).
 */
export function modoDeAutenticacao(env: NodeJS.ProcessEnv = process.env): ModoAutenticacao {
  if (env.AUTH_MODO === "firebase" || env.AUTH_MODO === "desenvolvimento") return env.AUTH_MODO;
  return firebaseConfigurado(env) ? "firebase" : "desenvolvimento";
}

/** O usuário de teste nunca funciona em produção, a não ser com uma chave explícita. */
export function desenvolvimentoPermitido(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== "production" || env.PERMITIR_USUARIO_TESTE === "sim";
}

function segredo(): string {
  const s = process.env.SESSAO_SEGREDO;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production") throw new Error("Defina SESSAO_SEGREDO (16+ caracteres) no .env");
  return "segredo-local-de-desenvolvimento";
}

function assinar(valor: string): string {
  return createHmac("sha256", segredo()).update(valor).digest("base64url");
}

/** Cookie do modo de desenvolvimento: "dev.<firebaseUid>.<assinatura>". */
export function cookieDeDesenvolvimento(firebaseUid: string): string {
  return `dev.${firebaseUid}.${assinar(firebaseUid)}`;
}

export function lerCookieDeDesenvolvimento(cookie: string): string | null {
  const [prefixo, uid, assinatura, ...resto] = cookie.split(".");
  if (prefixo !== "dev" || !uid || !assinatura || resto.length) return null;
  const esperado = Buffer.from(assinar(uid));
  const recebido = Buffer.from(assinatura);
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido) ? uid : null;
}

/** Acha (ou cria) o usuário e o primeiro negócio de que ele é membro. */
async function montarSessao(db: Banco, fb: UsuarioFirebase, modo: ModoAutenticacao, criarSeNaoExiste: boolean): Promise<Sessao> {
  return comoSistema(db, async (tx) => {
    let [usuario] = await tx.select().from(usuarios).where(eq(usuarios.firebaseUid, fb.uid));
    if (!usuario && criarSeNaoExiste) {
      [usuario] = await tx.insert(usuarios).values({ firebaseUid: fb.uid, email: fb.email, nome: fb.nome }).returning();
    }
    if (!usuario) throw new ErroDominio("nao_autenticado", "Sessão inválida");
    // Vários negócios: por ora entra no primeiro (a tela "escolher negócio" vem depois).
    const [membro] = await tx
      .select({ papel: membros.papel, negocio: negocios })
      .from(membros)
      .innerJoin(negocios, eq(negocios.id, membros.negocioId))
      .where(and(eq(membros.usuarioId, usuario.id)))
      .orderBy(asc(membros.criadoEm))
      .limit(1);
    if (!membro) throw new ErroDominio("proibido", "Este usuário ainda não faz parte de nenhum negócio");
    return {
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, idioma: usuario.idioma },
      negocio: paraNegocioDto(membro.negocio),
      papel: membro.papel,
      modo,
    };
  });
}

/** Login: devolve a sessão e o valor do cookie. */
export async function entrar(db: Banco, dados: { idToken?: string }): Promise<{ sessao: Sessao; cookie: string }> {
  const modo = modoDeAutenticacao();
  if (dados.idToken) {
    if (modo !== "firebase") throw new ErroDominio("proibido", "Login pelo Firebase não está ligado");
    const v = await obterVerificadorFirebase();
    const { cookie, usuario } = await v.criarCookieDeSessao(dados.idToken, DURACAO_SESSAO_MS).catch(() => {
      throw new ErroDominio("nao_autenticado", "Token do Firebase inválido");
    });
    return { sessao: await montarSessao(db, usuario, "firebase", true), cookie };
  }
  if (modo !== "desenvolvimento" || !desenvolvimentoPermitido())
    throw new ErroDominio("proibido", "O usuário de teste só existe no modo de desenvolvimento");
  const usuario = { uid: USUARIO_TESTE.firebaseUid, email: USUARIO_TESTE.email, nome: USUARIO_TESTE.nome };
  return { sessao: await montarSessao(db, usuario, "desenvolvimento", false), cookie: cookieDeDesenvolvimento(usuario.uid) };
}

/** Lê a sessão a partir do cookie. Lança `nao_autenticado` se não houver. */
export async function lerSessao(db: Banco, cookie: string | undefined): Promise<Sessao> {
  if (!cookie) throw new ErroDominio("nao_autenticado", "Entre para continuar");
  const uidDev = lerCookieDeDesenvolvimento(cookie);
  if (uidDev) {
    if (modoDeAutenticacao() !== "desenvolvimento" || !desenvolvimentoPermitido())
      throw new ErroDominio("nao_autenticado", "Sessão de teste não vale neste modo");
    return montarSessao(db, { uid: uidDev, email: "", nome: "" }, "desenvolvimento", false);
  }
  if (modoDeAutenticacao() !== "firebase") throw new ErroDominio("nao_autenticado", "Sessão inválida");
  const v = await obterVerificadorFirebase();
  const usuario = await v.verificarCookieDeSessao(cookie).catch(() => {
    throw new ErroDominio("nao_autenticado", "Sessão expirada");
  });
  return montarSessao(db, usuario, "firebase", false);
}

export function contextoDaSessao(db: Banco, sessao: Sessao): Contexto {
  return { db, negocioId: sessao.negocio.id, usuarioId: sessao.usuario.id, papel: sessao.papel, agora: () => new Date() };
}
