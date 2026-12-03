import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PaginaEquipe } from "@/equipe/components/PaginaEquipe";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("equipe.titulo") };
}

export default async function Pagina({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <PaginaEquipe />;
}
