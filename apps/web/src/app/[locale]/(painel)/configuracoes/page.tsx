import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PaginaConfiguracoes } from "@/tenant/components/PaginaConfiguracoes";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("configuracoes.titulo") };
}

export default async function Pagina({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <PaginaConfiguracoes />;
}
