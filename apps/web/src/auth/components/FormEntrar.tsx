"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { LogInIcon, FlaskConicalIcon } from "lucide-react";
import { useEntrar } from "@suite/cliente";
import { useRouter } from "@/tenant/i18n/navegacao";
import { Botao } from "@/shared/ui/botao";
import { Campo, Entrada } from "@/shared/ui/campos";
import { useMensagemDeErro } from "@/shared/hooks/useMensagemDeErro";

export type ConfigFirebaseCliente = { apiKey: string; authDomain: string; projectId: string } | null;

/** Pega o idToken do Firebase no navegador (SDK carregado só quando usado). */
async function tokenDoFirebase(config: NonNullable<ConfigFirebaseCliente>, metodo: "senha" | "google", email = "", senha = "") {
  const { initializeApp, getApps } = await import("firebase/app");
  const { getAuth, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider } = await import("firebase/auth");
  const app = getApps()[0] ?? initializeApp(config);
  const auth = getAuth(app);
  const cred =
    metodo === "google" ? await signInWithPopup(auth, new GoogleAuthProvider()) : await signInWithEmailAndPassword(auth, email, senha);
  return cred.user.getIdToken();
}

export function FormEntrar({ modo, firebase }: { modo: "desenvolvimento" | "firebase"; firebase: ConfigFirebaseCliente }) {
  const t = useTranslations("entrar");
  const router = useRouter();
  const mensagemDeErro = useMensagemDeErro();
  const [erro, setErro] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const entrar = useEntrar({
    mutation: {
      onSuccess: () => router.replace("/agenda"),
      onError: (e) => setErro(mensagemDeErro(e)),
    },
  });

  if (modo === "desenvolvimento") {
    return (
      <div className="grid gap-4">
        <p className="rounded-lg border border-dashed bg-muted/60 p-3 text-sm text-muted-foreground">{t("avisoDesenvolvimento")}</p>
        <Botao tamanho="grande" onClick={() => entrar.mutate({ data: {} })} disabled={entrar.isPending}>
          <FlaskConicalIcon />
          {t("usuarioTeste")}
        </Botao>
        {erro ? <p role="alert" className="text-sm text-destructive">{erro}</p> : null}
      </div>
    );
  }

  const viaFirebase = async (metodo: "senha" | "google") => {
    setErro(null);
    try {
      if (!firebase) throw new Error("firebase sem configuração no navegador");
      const idToken = await tokenDoFirebase(firebase, metodo, email, senha);
      entrar.mutate({ data: { idToken } });
    } catch {
      setErro(t("falhou"));
    }
  };

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void viaFirebase("senha");
      }}
    >
      <Campo rotulo={t("email")} htmlFor="email">
        <Entrada id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Campo>
      <Campo rotulo={t("senha")} htmlFor="senha">
        <Entrada id="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
      </Campo>
      <Botao type="submit" tamanho="grande" disabled={entrar.isPending}>
        <LogInIcon />
        {t("entrar")}
      </Botao>
      <Botao type="button" variante="contorno" onClick={() => void viaFirebase("google")}>
        {t("google")}
      </Botao>
      {erro ? <p role="alert" className="text-sm text-destructive">{erro}</p> : null}
    </form>
  );
}
