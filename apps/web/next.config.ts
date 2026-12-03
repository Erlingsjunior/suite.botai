import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const comIntl = createNextIntlPlugin("./src/tenant/i18n/requisicao.ts");

const config: NextConfig = {
  // Pacotes do monorepo são TypeScript puro: o Next transpila.
  transpilePackages: ["@suite/cliente", "@suite/i18n", "@suite/tema"],
  // PGlite (Postgres em WebAssembly) e o Firebase Admin rodam só no servidor, fora do bundle.
  serverExternalPackages: ["@electric-sql/pglite", "firebase-admin", "postgres"],
  typedRoutes: false,
};

export default comIntl(config);
