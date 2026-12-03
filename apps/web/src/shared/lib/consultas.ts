import type { QueryClient } from "@tanstack/react-query";

/** Invalida as consultas geradas pelo Kubb cujo primeiro pedaço da chave é `{ url }`. */
export function invalidarPorUrl(qc: QueryClient, ...prefixos: string[]) {
  return qc.invalidateQueries({
    predicate: (q) => {
      const chave = q.queryKey[0] as { url?: string } | undefined;
      return typeof chave?.url === "string" && prefixos.some((p) => chave.url!.startsWith(p));
    },
  });
}
