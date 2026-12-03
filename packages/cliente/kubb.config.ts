import { defineConfig } from "@kubb/core";
import { pluginOas } from "@kubb/plugin-oas";
import { pluginTs } from "@kubb/plugin-ts";
import { pluginZod } from "@kubb/plugin-zod";
import { pluginClient } from "@kubb/plugin-client";
import { pluginReactQuery } from "@kubb/plugin-react-query";

/**
 * Gera, a partir do contrato único (`packages/contrato/openapi.yaml`):
 * tipos, schemas Zod, cliente fetch e hooks do TanStack Query.
 * Saída em `src/gerado/` (fora do Git; rode `pnpm gerar`).
 *
 * Kubb 4: o Kubb 5 exige Node >= 22.22. Ao atualizar o Node, dá para migrar.
 */
export default defineConfig({
  root: ".",
  input: { path: "../contrato/openapi.yaml" },
  output: { path: "./src/gerado", clean: true, barrelType: "named", format: false, lint: false },
  plugins: [
    pluginOas({ validate: true, generators: [] }),
    pluginTs({ output: { path: "./tipos" }, enumType: "literal", dateType: "string" }),
    pluginZod({ output: { path: "./zod" }, typed: false, dateType: "stringOffset", version: "4", inferred: true }),
    pluginClient({
      output: { path: "./cliente" },
      importPath: "../../http",
      dataReturnType: "data",
      paramsType: "object",
      pathParamsType: "object",
    }),
    pluginReactQuery({
      output: { path: "./hooks" },
      client: { importPath: "../../http", dataReturnType: "data" },
      paramsType: "object",
      pathParamsType: "object",
      suspense: false,
    }),
  ],
});
