import * as React from "react";
import { cn } from "@/shared/utils/classes";

/** Card do shadcn/ui. */
export function Cartao({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card" className={cn("rounded-xl border bg-card text-card-foreground shadow-sm", className)} {...props} />;
}
export function CabecalhoCartao({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("grid gap-1 px-5 pt-5", className)} {...props} />;
}
export function TituloCartao({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 className={cn("font-semibold leading-tight", className)} {...props} />;
}
export function DescricaoCartao({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}
export function ConteudoCartao({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("p-5", className)} {...props} />;
}

export function Selo({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap", className)}
      {...props}
    />
  );
}
