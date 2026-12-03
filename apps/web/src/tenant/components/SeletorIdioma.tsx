"use client";
import { useLocale, useTranslations } from "next-intl";
import { LanguagesIcon } from "lucide-react";
import { IDIOMAS, type Idioma } from "@suite/i18n";
import { usePathname, useRouter } from "@/tenant/i18n/navegacao";

/** Troca o idioma mantendo a página. */
export function SeletorIdioma() {
  const t = useTranslations();
  const idioma = useLocale() as Idioma;
  const router = useRouter();
  const caminho = usePathname();
  return (
    <label className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-sm">
      <LanguagesIcon className="size-4 text-muted-foreground" aria-hidden />
      <span className="sr-only">{t("comum.idioma")}</span>
      <select
        className="bg-transparent outline-none cursor-pointer"
        value={idioma}
        onChange={(e) =>
          router.replace(caminho, { locale: e.target.value as Idioma })
        }
      >
        {IDIOMAS.map((i) => (
          <option key={i} value={i}>
            {t(`idiomas.${i}`)}
          </option>
        ))}
      </select>
    </label>
  );
}
