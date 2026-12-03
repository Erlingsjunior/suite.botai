import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { MENSAGENS } from "@suite/i18n";
import { roteamento } from "./roteamento";

export default getRequestConfig(async ({ requestLocale }) => {
  const pedido = await requestLocale;
  const locale = hasLocale(roteamento.locales, pedido) ? pedido : roteamento.defaultLocale;
  return { locale, messages: MENSAGENS[locale] };
});
