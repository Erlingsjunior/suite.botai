import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./src/shared/testes/server-only-vazio.ts", import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/shared/testes/preparar.ts"],
    // PGlite carrega WebAssembly: os testes de banco demoram um pouco mais.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    server: { deps: { inline: ["@suite/cliente"] } },
  },
});
