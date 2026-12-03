// Regras de lint da Suíte. A regra que mais importa: um domínio de negócio não
// entra nas pastas internas de outro; conversa só pelo index do domínio (@/equipe, @/catalogo...).
import tseslint from "typescript-eslint";

const DOMINIOS = ["agenda", "equipe", "catalogo", "notificacoes"];

export default tseslint.config(
  { ignores: ["**/gerado/**", ".next/**", "next-env.d.ts"] },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  ...DOMINIOS.map((dominio) => ({
    files: [`src/${dominio}/**/*.{ts,tsx}`],
    ignores: [`src/${dominio}/__tests__/**`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: DOMINIOS.filter((d) => d !== dominio).map((outro) => ({
            group: [`@/${outro}/*`],
            message: `Use o index do domínio: import { ... } from "@/${outro}".`,
          })),
        },
      ],
    },
  })),
);
