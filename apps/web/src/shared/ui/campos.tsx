import * as React from "react";
import { cn } from "@/shared/utils/classes";

const base =
  "h-9 w-full min-w-0 rounded-md border border-input bg-card px-3 py-1 text-sm shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive";

/** Input do shadcn/ui. */
export function Entrada({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn(base, className)} {...props} />;
}

/** Select nativo com o visual do shadcn/ui (acessível e ótimo no celular). */
export function Selecao({ className, ...props }: React.ComponentProps<"select">) {
  return <select data-slot="select" className={cn(base, "pr-8", className)} {...props} />;
}

export function Rotulo({ className, ...props }: React.ComponentProps<"label">) {
  return <label data-slot="label" className={cn("text-sm font-medium leading-none select-none", className)} {...props} />;
}

export function Campo({ rotulo, htmlFor, children, ajuda }: { rotulo: string; htmlFor?: string; children: React.ReactNode; ajuda?: string }) {
  return (
    <div className="grid gap-1.5">
      <Rotulo htmlFor={htmlFor}>{rotulo}</Rotulo>
      {children}
      {ajuda ? <p className="text-xs text-muted-foreground">{ajuda}</p> : null}
    </div>
  );
}

export function Caixinha({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  return <input type="checkbox" className={cn("size-4 rounded accent-primary cursor-pointer", className)} {...props} />;
}
