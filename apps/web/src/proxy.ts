import createMiddleware from "next-intl/middleware";
import { roteamento } from "./tenant/i18n/roteamento";

/** Põe o idioma no caminho (/ → /pt-BR). A sessão é conferida no layout do painel e em cada rota da API. */
export default createMiddleware(roteamento);

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\..*).*)"],
};
