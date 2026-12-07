import { createContext, useContext } from "react";

// Where Arc's tooltips, popovers, menus and dialogs render. Miolo sets it around a Board so they carry the Board's
// direction (its data-style and variables); elsewhere they render in the page body, as before.
export const PortalContainer = createContext<HTMLElement | null>(null);

export function usePortalContainer(): HTMLElement | undefined {
  return useContext(PortalContainer) ?? undefined;
}
