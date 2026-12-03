import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/tenant/i18n/navegacao";
import { sessaoDaPagina } from "@/auth/servidor";
import { ProvedorSessao } from "@/tenant/components/ProvedorSessao";
import { EstiloDoTema } from "@/tenant/components/EstiloDoTema";
import { Cabecalho } from "@/tenant/components/Cabecalho";

/** Tudo do painel exige sessão. O tema do negócio é aplicado aqui. */
export default async function LayoutPainel({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sessao = await sessaoDaPagina();
  if (!sessao) return redirect({ href: "/entrar", locale });
  return (
    <ProvedorSessao sessao={sessao}>
      <EstiloDoTema tema={sessao.negocio.tema} />
      <div className="flex min-h-dvh flex-col">
        <Cabecalho />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5">{children}</main>
      </div>
    </ProvedorSessao>
  );
}
