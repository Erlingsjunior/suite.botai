import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { roteamento } from "@/tenant/i18n/roteamento";
import { Provedores } from "@/shared/ui/provedores";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Suíte T.I.Sunami", template: "%s · Suíte" },
  description: "Agenda, equipe e serviços do seu negócio, lidos ao vivo pelo seu chatbot.",
};

export function generateStaticParams() {
  return roteamento.locales.map((locale) => ({ locale }));
}

/** Aplica o tema claro/escuro salvo antes da primeira pintura (sem piscar). */
const scriptTema = `try{var t=localStorage.getItem("suite-tema");if(t==="escuro"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default async function LayoutRaiz({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(roteamento.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <Provedores>{children}</Provedores>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
