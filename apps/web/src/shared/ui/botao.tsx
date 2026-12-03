import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/shared/utils/classes";

/** Button do shadcn/ui. */
export const variantesBotao = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variante: {
        padrao: "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90",
        destrutivo: "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90",
        contorno: "border bg-card shadow-xs hover:bg-accent hover:text-accent-foreground",
        secundario: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        fantasma: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      tamanho: {
        padrao: "h-9 px-4 py-2",
        pequeno: "h-8 gap-1.5 rounded-md px-3 text-xs",
        grande: "h-10 rounded-md px-6",
        icone: "size-9",
      },
    },
    defaultVariants: { variante: "padrao", tamanho: "padrao" },
  },
);

export function Botao({
  className,
  variante,
  tamanho,
  comoFilho = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof variantesBotao> & { comoFilho?: boolean }) {
  const Comp = comoFilho ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(variantesBotao({ variante, tamanho, className }))} {...props} />;
}
