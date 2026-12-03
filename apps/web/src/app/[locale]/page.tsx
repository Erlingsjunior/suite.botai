import { redirect } from "@/tenant/i18n/navegacao";

export default async function Inicio({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: "/agenda", locale });
}
