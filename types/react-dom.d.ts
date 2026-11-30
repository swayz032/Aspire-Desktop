/** Portal signature used by web overlays; react-dom is already a runtime dependency. */
declare module "react-dom" {
  import type { ReactNode, ReactPortal, Key } from "react";
  export function createPortal(
    children: ReactNode,
    container: Element | DocumentFragment,
    key?: Key | null,
  ): ReactPortal;
}
