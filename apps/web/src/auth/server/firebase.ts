import "server-only";

/**
 * Firebase Authentication no servidor. Decidido, mas ainda DESLIGADO:
 * liga sozinho quando o `.env` tiver FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL e
 * FIREBASE_PRIVATE_KEY (conta de serviço). Nenhuma conta foi criada por esta fase.
 */

export type UsuarioFirebase = { uid: string; email: string; nome: string };

/** O que a sessão precisa do Firebase (trocável nos testes). */
export interface VerificadorFirebase {
  /** Confere o idToken vindo do login e devolve um cookie de sessão de longa duração. */
  criarCookieDeSessao(idToken: string, duracaoMs: number): Promise<{ cookie: string; usuario: UsuarioFirebase }>;
  /** Confere o cookie de sessão (inclusive se foi revogado). */
  verificarCookieDeSessao(cookie: string): Promise<UsuarioFirebase>;
}

export function firebaseConfigurado(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY);
}

let verificador: VerificadorFirebase | null = null;

export function definirVerificadorFirebase(v: VerificadorFirebase | null) {
  verificador = v;
}

/** Verificador real, com o Firebase Admin (carregado só quando precisa). */
export async function obterVerificadorFirebase(): Promise<VerificadorFirebase> {
  if (verificador) return verificador;
  if (!firebaseConfigurado()) throw new Error("Firebase não configurado: preencha FIREBASE_* no .env");
  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const { getAuth } = await import("firebase-admin/auth");
  const app =
    getApps()[0] ??
    initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      }),
    });
  const auth = getAuth(app);
  const paraUsuario = (t: { uid: string; email?: string; name?: string }): UsuarioFirebase => ({
    uid: t.uid,
    email: t.email ?? "",
    nome: t.name ?? t.email ?? "Usuário",
  });
  verificador = {
    async criarCookieDeSessao(idToken, duracaoMs) {
      const decodificado = await auth.verifyIdToken(idToken, true);
      const cookie = await auth.createSessionCookie(idToken, { expiresIn: duracaoMs });
      return { cookie, usuario: paraUsuario(decodificado) };
    },
    async verificarCookieDeSessao(cookie) {
      return paraUsuario(await auth.verifySessionCookie(cookie, true));
    },
  };
  return verificador;
}
