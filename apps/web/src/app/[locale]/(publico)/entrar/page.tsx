import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/tenant/i18n/navegacao";
import { modoDeAutenticacao, sessaoDaPagina } from "@/auth/servidor";
import { FormEntrar } from "@/auth/components/FormEntrar";
import { SeletorIdioma } from "@/tenant/components/SeletorIdioma";

export default async function PaginaEntrar({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (await sessaoDaPagina()) redirect({ href: "/agenda", locale });
  const t = await getTranslations("entrar");
  const firebase =
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
      ? {
          apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
          authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
          projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        }
      : null;

  return (
    <main className="relative grid min-h-dvh place-items-center bg-gradient-to-br from-accent via-background to-background p-4">
      <div className="absolute top-4 right-4">
        <SeletorIdioma />
      </div>
      <div className="w-full max-w-sm rounded-2xl border bg-card p-8 shadow-lg">
        <div className="mb-6 grid gap-1 text-center">
          <span className="mx-auto mb-2 grid size-12 place-items-center rounded-xl bg-primary text-2xl text-primary-foreground" aria-hidden>
            🌊
          </span>
          <h1 className="text-xl font-semibold">{t("titulo")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitulo")}</p>
        </div>
        <FormEntrar modo={modoDeAutenticacao()} firebase={firebase} />
      </div>
    </main>
  );
}
