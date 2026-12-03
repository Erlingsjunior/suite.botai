import { defineRouting } from "next-intl/routing";
import { IDIOMA_PADRAO, IDIOMAS } from "@suite/i18n";

/** Idioma no começo do caminho: /pt-BR/agenda, /es/agenda, /en/agenda. */
export const roteamento = defineRouting({
  locales: IDIOMAS,
  defaultLocale: IDIOMA_PADRAO,
  localePrefix: "always",
});
