import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PaginaAgenda } from "@/agenda/components/PaginaAgenda";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("agenda.titulo") };
}

export default async function Pagina({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <PaginaAgenda />;
}
