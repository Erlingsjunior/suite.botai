import { createNavigation } from "next-intl/navigation";
import { roteamento } from "./roteamento";

/** Link e navegação que mantêm o idioma no caminho. */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(roteamento);
