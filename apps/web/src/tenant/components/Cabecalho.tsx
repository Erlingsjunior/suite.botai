"use client";
import { useTranslations } from "next-intl";
import { CalendarDaysIcon, LogOutIcon, ScissorsIcon, SettingsIcon, UsersIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSair } from "@suite/cliente";
import { Link, usePathname, useRouter } from "@/tenant/i18n/navegacao";
import { cn } from "@/shared/utils/classes";
import { Botao } from "@/shared/ui/botao";
import { useSessao } from "./ProvedorSessao";
import { SeletorIdioma } from "./SeletorIdioma";
import { AlternarTema } from "./AlternarTema";

const ITENS = [
  { href: "/agenda", chave: "agenda", Icone: CalendarDaysIcon },
  { href: "/equipe", chave: "equipe", Icone: UsersIcon },
  { href: "/catalogo", chave: "servicos", Icone: ScissorsIcon },
  { href: "/configuracoes", chave: "configuracoes", Icone: SettingsIcon },
] as const;

export function Cabecalho() {
  const t = useTranslations("navegacao");
  const { negocio, usuario } = useSessao();
  const caminho = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const sair = useSair({
    mutation: {
      onSuccess: () => {
        qc.clear();
        router.replace("/entrar");
      },
    },
  });

  return (
    <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur supports-[backdrop-filter]:bg-card/75">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
        <Link href="/agenda" className="flex min-w-0 items-center gap-2 font-semibold">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground" aria-hidden>
            {negocio.nome.slice(0, 1).toUpperCase()}
          </span>
          <span className="truncate">{negocio.nome}</span>
        </Link>
        <nav aria-label={t("menu")} className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
          {ITENS.map(({ href, chave, Icone }) => {
            const ativo = caminho.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={ativo ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
                  ativo && "bg-accent text-accent-foreground",
                )}
              >
                <Icone className="size-4" aria-hidden />
                {t(chave)}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <SeletorIdioma />
          <AlternarTema />
          <span className="hidden px-2 text-sm text-muted-foreground lg:inline">{usuario.nome}</span>
          <Botao variante="fantasma" tamanho="icone" aria-label={t("sair")} title={t("sair")} onClick={() => sair.mutate()}>
            <LogOutIcon />
          </Botao>
        </div>
      </div>
    </header>
  );
}
