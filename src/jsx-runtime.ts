import type { Directives } from "./runtime/activation.js";
import type { NativeElements } from "./html.js";
import type { Child } from "./types.js";

// Erased call signature used by the renderer after checking JSX at the call site.
export type Props = Record<string, unknown>;
export type Component = (props: Props) => unknown;
export type VNode = { type: string | Component; props: Props };

// Keep JSX local to jsxImportSource. Applications can augment IntrinsicElements.
export namespace JSX {
  export type Element = VNode;
  export type ElementType = keyof IntrinsicElements | ((props: never) => Child | Promise<Child>);
  export interface IntrinsicElements extends NativeElements {}
  export type IntrinsicAttributes = Directives;
  export interface ElementChildrenAttribute { children: Child }
}

export function jsx(type: VNode["type"], props: Props): VNode {
  return { type, props };
}
export { jsx as jsxs, jsx as jsxDEV };
export function Fragment(props: { children?: Child }) { return props.children; }
