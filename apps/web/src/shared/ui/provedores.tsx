"use client";
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { ErroApi } from "@suite/cliente";

/** TanStack Query + avisos (toasts) para todas as telas. */
export function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: true,
            retry: (falhas, erro) => !(erro instanceof ErroApi && erro.status < 500) && falhas < 2,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={cliente}>
      {children}
      <Toaster richColors closeButton position="top-center" />
    </QueryClientProvider>
  );
}
